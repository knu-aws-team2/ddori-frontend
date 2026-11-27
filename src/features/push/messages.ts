// 재난 알림 받기 카드 문구. 아이는 해요체, 보호자는 높임말이다. 중간점과 em-dash 는 쓰지 않는다.

type RoleCopy = {
  prompt: string
  done: string
  granted: string
  deniedApp: string
  deniedBrowser: string
  iosBrowser: string
  samsungBrowser: string
  unsupported: string
  unavailable: string
  error: string
}

export const pushMessages = {
  title: '재난 알림 받기',
  enable: '알림 켜기',
  enabling: '켜는 중...',
  retry: '다시 해 보기',
  child: {
    prompt: '앱을 닫아도 재난 알림이 오면 바로 알려 줘요.',
    done: '알림을 켰어요.',
    granted: '알림을 받고 있어요.',
    deniedApp:
      '알림이 꺼져 있어요. 어른에게 이 화면을 보여 주고 켜 달라고 해요.',
    deniedBrowser:
      '알림이 꺼져 있어요. 어른에게 이 화면을 보여 주고 켜 달라고 해요.',
    iosBrowser: '홈 화면에 추가해야 알림이 와요. 어른과 함께 해요.',
    unsupported: '이 휴대폰에서는 알림이 오지 않아요. 어른에게 보여 줘요.',
    samsungBrowser:
      '삼성 인터넷에서는 알림이 안 올 수 있어요. 어른에게 크롬으로 설치해 달라고 해요.',
    unavailable: '지금은 알림을 켤 수 없어요. 잠시 뒤에 다시 해 봐요.',
    error: '지금은 알림을 켜지 못했어요. 조금 뒤에 다시 눌러 줘요.',
    // 아이가 휴대폰을 보여 주면 어른이 바로 따라 할 수 있게 카드 아래에 한 줄 더 둔다.
    adult: {
      deniedApp: '어른께: 휴대폰 설정에서 또리 알림을 켜 주세요.',
      deniedBrowser:
        '어른께: 브라우저 주소창 옆 사이트 설정에서 알림을 허용해 주세요.',
      iosBrowser:
        '어른께: 공유 버튼(네모에 위쪽 화살표 모양)을 누르고 홈 화면에 추가를 골라 주세요.',
      unsupported:
        '어른께: 휴대폰을 최신 버전으로 업데이트하거나 크롬이나 사파리로 열어 주세요.',
    },
  },
  guardian: {
    prompt:
      '앱을 닫아도 아이에게 재난 알림이 가거나 아이가 응답하면 알려 드려요.',
    done: '알림을 켰어요.',
    granted: '알림을 받고 있어요.',
    deniedApp: '알림이 꺼져 있어요. 휴대폰 설정에서 또리 알림을 켜 주세요.',
    deniedBrowser:
      '알림이 꺼져 있어요. 브라우저 주소창 옆 사이트 설정에서 알림을 허용해 주세요.',
    iosBrowser:
      '홈 화면에 추가하면 알림을 받을 수 있어요. 공유 버튼(네모에 위쪽 화살표 모양)을 누르고 홈 화면에 추가를 골라 주세요.',
    samsungBrowser:
      '삼성 인터넷에서는 알림이 안 올 수 있어요. 크롬에서 열고 메뉴의 앱 설치로 설치해 주세요.',
    unsupported:
      '이 브라우저에서는 알림을 받을 수 없어요. 크롬이나 사파리로 열어 주세요.',
    unavailable: '지금은 알림을 켤 수 없어요. 잠시 뒤에 다시 해 주세요.',
    error: '지금은 알림을 켜지 못했어요. 조금 뒤에 다시 눌러 주세요.',
  },
} satisfies Record<string, unknown> & {
  child: RoleCopy & { adult: Record<string, string> }
  guardian: RoleCopy
}
