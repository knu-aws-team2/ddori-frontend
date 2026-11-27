// 보호자 대피소 탭(/guardian/shelter) 문구. Figma 시안이 없어 P-05, P-06 말투를 따른다. 중간점과 em-dash 는 쓰지 않는다.
export const shelterMessages = {
  pageTitle: '대피소',
  heading: (childName: string) => `${childName} 동네 대피소`,
  childPicker: '대피소를 볼 아이',
  childrenLoading: '아이 목록을 불러오는 중이에요.',
  childrenError: '아이 목록을 불러오지 못했어요.',
  childrenOffline: '인터넷에 연결되어 있지 않아 아이 목록을 불러오지 못했어요.',
  childrenRetry: '아이 목록 다시 불러오기',
  noChildTitle: '아직 연결된 아이가 없어요',
  noChildBody: '아이를 등록하면 아이 동네 대피소를 볼 수 있어요.',
  registerChild: '아이 등록하기',
  // 보호자는 아이의 지금 위치를 모른다. 정렬과 길 안내가 보호자 기기 위치 기준임을 밝힌다.
  locationIdle:
    '지금은 이름 순서예요. 내 위치로 찾기를 누르면 내 위치에서 가까운 곳부터 보여 드려요.',
  locationReady:
    '내 위치에서 가까운 순이에요. 아이가 있는 곳과는 다를 수 있어요.',
  locationDenied:
    '위치 권한이 꺼져 있어요. 브라우저 설정에서 켜면 내 위치에서 가까운 순으로 볼 수 있어요.',
  locationUnavailable: '지금은 위치를 찾지 못했어요. 다시 눌러 주세요.',
  emptyTitle: '이 동네 대피소 정보가 아직 없어요',
  noRegionTitle: (childName: string) => `${childName}의 지역이 아직 없어요`,
  emptyBody: '아이와 함께 집 근처 넓은 곳을 미리 정해 두세요.',
}
