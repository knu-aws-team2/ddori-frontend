import { HttpResponse } from 'msw'

const FRAME_BYTES = 417

/** 소리가 없는 MPEG-1 Layer III 프레임(128kbps, 44.1kHz)을 이어 붙인 MP3. 프레임마다 약 26ms 다. */
export function silentMp3(frames = 100): Uint8Array {
  const bytes = new Uint8Array(frames * FRAME_BYTES)
  for (let i = 0; i < frames; i += 1) {
    bytes.set([0xff, 0xfb, 0x90, 0xc4], i * FRAME_BYTES)
  }
  return bytes
}

/** 음성 API 의 성공 응답. */
export function mp3Response(): Response {
  return new HttpResponse(silentMp3(), {
    status: 200,
    headers: { 'Content-Type': 'audio/mpeg' },
  })
}
