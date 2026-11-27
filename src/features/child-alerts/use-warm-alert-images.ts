import { useEffect } from 'react'
import checkImage from '@/shared/assets/response/check.png'
import sirenImage from '@/shared/assets/response/siren.png'
import totoCheer from '@/shared/assets/characters/toto-cheer.png'
import totoEvacuate from '@/shared/assets/characters/toto-evacuate.png'

/** 재난 알림(K-02, K-03)과 괜찮아요 완료(K-04) 화면에서 쓰는 그림. */
const ALERT_FLOW_IMAGES = [totoEvacuate, totoCheer, sirenImage, checkImage]

// 받는 중인 Image 를 붙잡아 둔다. 참조가 없으면 브라우저가 객체를 치우면서 요청을 그만둘 수 있다.
const warming: HTMLImageElement[] = []

/**
 * 재난 알림 화면의 그림을 미리 받아 둔다(#146).
 * 그림은 precache 에서 빠져 있어서(vite.config.ts), 미리 받지 않으면 알림이 뜨는 순간에야 처음 받는다.
 * 그러면 느린 망에서 또또가 비어 보이거나 위쪽부터 그려진다. 받은 그림은 HTTP 캐시(1년)에 남는다.
 */
export function useWarmAlertImages(): void {
  useEffect(() => {
    // 다시 들어와도 HTTP 캐시에서 바로 나오므로 비용이 없다. 붙잡는 것은 마지막 묶음만 둔다.
    const images = ALERT_FLOW_IMAGES.map((src) => {
      const image = new Image()
      image.src = src
      return image
    })
    warming.splice(0, warming.length, ...images)
  }, [])
}
