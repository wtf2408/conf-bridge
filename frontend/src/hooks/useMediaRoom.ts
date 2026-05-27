import { useState, useEffect, useRef, useCallback } from 'react'
import { Device } from 'mediasoup-client'
import type { Transport } from 'mediasoup-client/lib/types'

export function useMediaRoom(conferenceId: string) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map())
  const [audioMuted, setAudioMuted] = useState(false)
  const [videoOff, setVideoOff] = useState(false)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState('')

  const wsRef = useRef<WebSocket | null>(null)
  const deviceRef = useRef<Device | null>(null)
  const sendTransportRef = useRef<Transport | null>(null)
  const recvTransportRef = useRef<Transport | null>(null)
  const audioTrackRef = useRef<MediaStreamTrack | null>(null)
  const videoTrackRef = useRef<MediaStreamTrack | null>(null)

  const audioCtxRef = useRef<AudioContext | null>(null)
  const destinationRef = useRef<MediaStreamAudioDestinationNode | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const pendingProduce = useRef<Map<string, { resolve: (id: string) => void; reject: (e: Error) => void }>>(new Map())

  function send(type: string, data: object = {}) {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, ...data }))
    }
  }

  function connectAudioTrack(track: MediaStreamTrack) {
    if (!audioCtxRef.current || !destinationRef.current) return
    const source = audioCtxRef.current.createMediaStreamSource(new MediaStream([track]))
    source.connect(destinationRef.current)
  }

  useEffect(() => {
    if (!conferenceId) return
    const token = localStorage.getItem('access_token')
    if (!token) return

    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const ws = new WebSocket(`${proto}://${window.location.host}/media/${conferenceId}?token=${token}`)
    wsRef.current = ws

    ws.onopen = () => send('join')
    ws.onclose = () => setConnected(false)
    ws.onerror = () => setError('Не удалось подключиться к медиа-серверу')

    ws.onmessage = async (e: MessageEvent) => {
      const msg = JSON.parse(e.data)
      await handleMsg(msg)
    }

    return () => {
      ws.close()
      sendTransportRef.current?.close()
      recvTransportRef.current?.close()
      localStream?.getTracks().forEach((t) => t.stop())
      if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop()
      audioCtxRef.current?.close()
    }
  }, [conferenceId])

  async function handleMsg(msg: any) {
    switch (msg.type) {
      case 'joined': {
        const device = new Device()
        await device.load({ routerRtpCapabilities: msg.routerRtpCapabilities })
        deviceRef.current = device
        send('create-transport', { direction: 'send' })
        break
      }

      case 'transport-created': {
        if (!deviceRef.current) return
        const { transportId, iceParameters, iceCandidates, dtlsParameters, direction } = msg

        if (direction === 'send') {
          const t = deviceRef.current.createSendTransport({
            id: transportId, iceParameters, iceCandidates, dtlsParameters,
          })
          sendTransportRef.current = t

          t.on('connect', ({ dtlsParameters: dtls }, callback, errback) => {
            try {
              send('connect-transport', { transportId: t.id, dtlsParameters: dtls })
              callback()
            } catch (e: any) { errback(e) }
          })

          t.on('produce', ({ kind, rtpParameters }, callback, errback) => {
            pendingProduce.current.set(kind, {
              resolve: (id: string) => callback({ id }),
              reject: (e: Error) => errback(e),
            })
            send('produce', { transportId: t.id, kind, rtpParameters })
          })

          try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
            setLocalStream(stream)
            audioTrackRef.current = stream.getAudioTracks()[0] || null
            videoTrackRef.current = stream.getVideoTracks()[0] || null

            // Инициализируем микшер и запись
            const audioCtx = new AudioContext()
            const destination = audioCtx.createMediaStreamDestination()
            audioCtxRef.current = audioCtx
            destinationRef.current = destination

            if (audioTrackRef.current) {
              connectAudioTrack(audioTrackRef.current)
              await t.produce({ track: audioTrackRef.current })
            }
            if (videoTrackRef.current) await t.produce({ track: videoTrackRef.current })

            chunksRef.current = []
            const recorder = new MediaRecorder(destination.stream)
            recorder.ondataavailable = (e) => {
              if (e.data.size > 0) chunksRef.current.push(e.data)
            }
            recorderRef.current = recorder
            recorder.start(1000)

          } catch {
            setError('Нет доступа к камере или микрофону')
          }

          send('create-transport', { direction: 'recv' })

        } else {
          const t = deviceRef.current.createRecvTransport({
            id: transportId, iceParameters, iceCandidates, dtlsParameters,
          })
          recvTransportRef.current = t

          t.on('connect', ({ dtlsParameters: dtls }, callback, errback) => {
            try {
              send('connect-transport', { transportId: t.id, dtlsParameters: dtls })
              callback()
            } catch (e: any) { errback(e) }
          })

          setConnected(true)
          send('get-producers')
        }
        break
      }

      case 'produced': {
        for (const [, pending] of pendingProduce.current) {
          pending.resolve(msg.producerId)
          pendingProduce.current.delete(msg.producerId)
          break
        }
        break
      }

      case 'producers-list': {
        if (!deviceRef.current || !recvTransportRef.current) return
        for (const { producerId } of msg.producers) {
          send('consume', { producerId, rtpCapabilities: deviceRef.current.rtpCapabilities })
        }
        break
      }

      case 'new-producer': {
        if (!deviceRef.current || !recvTransportRef.current) return
        send('consume', { producerId: msg.producerId, rtpCapabilities: deviceRef.current.rtpCapabilities })
        break
      }

      case 'consumer-created': {
        if (!recvTransportRef.current) return
        const consumer = await recvTransportRef.current.consume({
          id: msg.consumerId,
          producerId: msg.producerId,
          kind: msg.kind,
          rtpParameters: msg.rtpParameters,
        })
        send('resume-consumer', { consumerId: consumer.id })

        // Подключаем аудио участника в общий микшер
        if (consumer.kind === 'audio') {
          connectAudioTrack(consumer.track)
        }

        const uid: string = msg.userId || msg.producerId
        setRemoteStreams((prev) => {
          const next = new Map(prev)
          const existing = next.get(uid) || new MediaStream()
          existing.addTrack(consumer.track)
          next.set(uid, existing)
          return next
        })
        break
      }

      case 'producer-closed': {
        setRemoteStreams((prev) => {
          const next = new Map(prev)
          next.delete(msg.userId)
          return next
        })
        break
      }
    }
  }

  const stopRecording = useCallback((): Promise<Blob> => {
    return new Promise((resolve) => {
      const recorder = recorderRef.current
      if (!recorder || recorder.state === 'inactive') {
        resolve(new Blob(chunksRef.current, { type: 'audio/webm' }))
        return
      }
      recorder.onstop = () => {
        resolve(new Blob(chunksRef.current, { type: 'audio/webm' }))
      }
      recorder.stop()
    })
  }, [])

  const toggleAudio = useCallback(() => {
    if (!audioTrackRef.current) return
    audioTrackRef.current.enabled = !audioTrackRef.current.enabled
    setAudioMuted(!audioTrackRef.current.enabled)
  }, [])

  const toggleVideo = useCallback(() => {
    if (!videoTrackRef.current) return
    videoTrackRef.current.enabled = !videoTrackRef.current.enabled
    setVideoOff(!videoTrackRef.current.enabled)
  }, [])

  return { localStream, remoteStreams, audioMuted, videoOff, connected, error, stopRecording, toggleAudio, toggleVideo }
}
