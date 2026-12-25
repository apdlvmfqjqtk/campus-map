// Ground coordinates follow the original scene.glb axes (east +x, south +z).
// Match distances to the corresponding OpenStreetMap building footprints.
export const METRES = 2.18;
export const categories = {
  main: ['본부·도서관', 'landmark', '#008665'],
  study: ['강의·연구', 'graduation-cap', '#3974dc'],
  life: ['학생복지', 'store', '#ea852d'],
  dorm: ['기숙사', 'bed-double', '#9161cf'],
  sport: ['문화·체육', 'volleyball', '#089ba4'],
  outdoor: ['야외시설', 'trees', '#509945'],
  travel: ['출입·교통', 'map-pin', '#526178'],
  medical: ['의료시설', 'hospital', '#da5362'],
};

export function rect(x, z, w, d, angle = 0) {
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => [x + (a * w * cos) / 2 - (b * d * sin) / 2, z + (a * w * sin) / 2 + (b * d * cos) / 2]);
}

// The local GLB export has unindexed triangles, Z-up in each of its first 14 meshes.
// Follow the bottom edges of the vertical faces to retain even the recessed wings.
function readOutlines(buffer) {
  const header = new DataView(buffer);
  const len = header.getUint32(12, true);
  const model = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, len)));
  return model.meshes.slice(0, 14).map(({ primitives }) => {
    const a = model.accessors[primitives[0].attributes.POSITION],
      v = model.bufferViews[a.bufferView];
    const xyz = new Float32Array(buffer, 28 + len + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * 3);
    const next = new Map();
    for (let i = 0; i < xyz.length; i += 9) {
      const bottom = [i, i + 3, i + 6].filter((j) => xyz[j + 2] === 0);
      if (bottom.length !== 2) continue;
      const [p, q] = bottom.map((j) => [+xyz[j].toFixed(3), -xyz[j + 1].toFixed(3)]);
      for (const [s, e] of [
        [p, q],
        [q, p],
      ]) {
        if (!next.has(String(s))) next.set(String(s), []);
        next.get(String(s)).push(e);
      }
    }
    const points = [];
    let key = next.keys().next().value;
    while (next.has(key)) {
      points.push(key.split(',').map(Number));
      const choices = next.get(key);
      next.delete(key);
      key = String(choices.find((p) => next.has(String(p))));
    }
    if (next.size || points.length < 3) throw new Error('건물 윤곽을 읽을 수 없습니다.');
    return points;
  });
}

function roadLines(segments) {
  const lines = [];
  for (const [x, , z, u, , w] of segments) {
    const last = lines.at(-1)?.at(-1);
    if (!last || last[0] !== x || last[1] !== z) lines.push([[x, z]]);
    lines.at(-1).push([u, w]);
  }
  return lines;
}

// Representative departments in the university tour. A department may use
// additional buildings, and its affiliation may vary with admission year.
const departments = {
  c1: [
    '스마트팜학부',
    '국방산업경영학부',
    '군사학과',
    '경영학부',
    '금융세무학부',
    '호텔관광학과',
    '글로벌경영학과',
    '마케팅비즈니스학과',
    '세무학과',
    '금융학과',
  ],
  c2: [
    '국방XR학부',
    '유아교육과',
    '사회복지학과',
    '특수교육과',
    '아동교육학과',
    '초등특수교육과',
    '중등특수교육과',
    '디지털콘텐츠학과',
    '시각디자인학과',
  ],
  c3: [
    '기업소프트웨어학부',
    '스마트보안학과',
    '국방반도체공학과',
    'ND산업디자인학부',
    '임상의약바이오학과',
    '식품생명공학과',
    '융합디자인학과',
    '임상의약학과',
    '의약바이오학과',
    '융합IT학과',
    '글로벌프론티어학과',
  ],
  c5: [
    '유무인항공학과',
    '재난안전소방학전공',
    '방위산업공학전공',
    '글로벌의료뷰티학전공',
    '스포츠의학전공',
    '심리상담치료학과',
    '재활퍼스널트레이닝학과',
    '드론기계학과',
  ],
  c6: ['국방경찰행정학부', '국방공무원학과', '경찰행정학과'],
  m0: ['의학과'],
  m10: ['간호학과'],
  m4: ['의공학과', '의료IT공학과', '의료공간디자인학과', '제약생명공학과', '의료신소재학과', '인공지능학과'],
  m13: [
    '작업치료학과',
    '병원경영학과',
    '안경광학과',
    '임상병리학과',
    '방사선학과',
    '치위생학과',
    '물리치료학과',
    '응급구조학과',
  ],
};

// The tour shows canopies, not surveyed door positions or opening hours.
// Keep each approach just outside its wall in the same coordinates as the roads.
export function defaultEntries(p) {
  if (!p.levels) return [];
  const names = {
    c0: '광장 쪽',
    c1: '인문학관 쪽',
    c2: '안뜰 쪽',
    c3: '중앙 출입구',
    c4: '분수대 쪽',
    c5: '안뜰 북쪽',
    c6: '의료공학관 쪽',
    c7: '광장 쪽',
    c8: '명곡정보관 쪽',
    c13: '대운동장 쪽',
  };
  const entries = [[names[p.id] || '정면 출입구', p.door]];
  if (p.id === 'c3') entries.push(['서편 출입구', [-57.1, 28.8]]);
  if (p.id === 'c5') entries.push(['안뜰 동쪽', [99.9, 6]], ['동문 쪽', [109.8, 5.3]]);
  return entries.map(([name, point]) => ({ name, point: [...point], enabled: true, manual: false }));
}

// Floor lists contain selected facilities from the university tour. The floor
// counts used to draw facades are visual estimates only, never displayed as facts.
function place(
  id,
  name,
  type,
  summary,
  pos,
  door,
  outline,
  levels = 0,
  style = '',
  info = '',
  keywords = ''
) {
  const floors = info
    ? info.split('|').map((item) => {
        const [floor, ...rest] = item.split(' ');
        return [floor, rest.join(' ')];
      })
    : [];
  const p = {
    id,
    name,
    type,
    summary,
    pos,
    door,
    outline,
    levels,
    style,
    floors,
    keywords,
    departments: departments[id] || [],
  };
  p.entries = defaultEntries(p);
  return p;
}
const road = (width, points, walkable = true) => ({ width, points, walkable });

// Let a building name and a room number be searched together. Keep confirmed
// directory entries separate from the optional room polygons drawn by users.
export function findFacility(p, query) {
  const norm = (s) => s.toLowerCase().replace(/[\s.·-]/g, '');
  const name = norm(p.name);
  let q = norm(query);
  if (!q || name.includes(q)) return;
  if (q.startsWith(name)) q = q.slice(name.length);
  for (const [label, text] of p.floors) {
    const item = text.split(' · ').find((s) => (q === 'cu' ? /\bCU\b/i.test(s) : norm(s).includes(q)));
    if (!item) continue;
    return { level: label.replace(/^(\d+)–\d+F$/, '$1F').replace('↑', ''), item };
  }
}

export function nonsan(buffer, segments) {
  const g = readOutlines(buffer),
    r = roadLines(segments);
  // GLB mesh 13 joins two independent halls. The university's residence
  // map identifies its diagonal west wing as Seonhaenghwa, not Banya.
  const banya = [[-2.2, -89.9], ...g[13].slice(3, 7), [-2.4, -97.55]];
  const seonhaenghwa = rect(-10.65, -89.1, 19, 6, -1.116);
  const places = [
    place(
      'c0',
      '명곡정보관',
      'main',
      '대학본부 · 명곡도서관',
      [18, -24],
      [18, -16],
      g[5],
      7,
      'classic',
      'B1 반야홀 · 학습실 · 시설팀 · 안전관리팀|1F 학생·장학 업무 · 입학취업부 · 장애학생지원센터 · 현장실습지원센터 · CU 편의점 · 인터넷카페 CUBE 무인프린터|2F 명곡도서관 · 도서 대출 · 자료실 · 공용사물함|3F G-station · 희영문화홀 · 글로컬대학사업추진단|4F 보존서고 · 총동문회실 · 고충처리상담실|5F 총장실 · 비서실|6F 무궁화장홀 · 세미나실 · 정보통신팀|7F 사이버스튜디오',
      '본관 중앙도서관 도서실 열람실'
    ),
    place(
      'c4',
      '건양회관',
      'life',
      '학생식당 · 편의시설',
      [34, 25],
      [31, 33],
      g[9],
      5,
      'hall',
      'B1 FUN LAB · SPORTS LAB · 성신컴퓨터|1F 학생식당 · 교직원식당 · 통학버스 업무 · 유학생조리실|2F 세븐일레븐 편의점 · 블루포트 카페(BLUEPOT) · 프린터실 · 복사실 · 서점·문구 · 안경점 · 무인사진관 · 하나은행 · 우편취급국(우체국)|3F 315호 보건진료소 · 예비군대대 · 총학생회 · 방송실 · 학보사 · 박범신 미니문학관|4F 413호 학생상담센터 · 인권센터 · 토익사무실|5F 국제교육팀 · 한국어교육센터 · 유학생지원센터 · 글로벌라운지',
      'GCC G.C.C 학식 매점 카페 식당 우체국 학생회관'
    ),
    place(
      'c3',
      '자연학관',
      'study',
      '강의실 · 실험실',
      [-43, 22],
      [-35, 28],
      g[2],
      4,
      'brick',
      '1F 111호 학부·학과 행정실 · CUBE 무인프린터 · 강의실 · 정보보호영재교육원 · 다빈치홀 · 글로벌 어학실|2F 반도체 실습실 · 실험실 · 교수연구실 · CLD 강의실|3F 융합디자인 스튜디오 · 실험실 · 프로젝트실 · 설계실 · 출력실|4F 강의실 · 전산실습실 · 융합발전소 · 중앙시약공급실',
      '자연과학'
    ),
    place(
      'c2',
      '인문학관',
      'study',
      '강의실 · 미디어 실습실',
      [-51, 74],
      [-51.5, 69.1],
      g[4],
      5,
      'brick',
      'B1 심폐소생술(CPR) 교육센터|1F 102호 학부·학과 행정실 · 강당 · PBL실 · CU 편의점 · 인터넷카페 CUBE 무인프린터|2F 취업상담실 · 자료실 · 장애학생학습지원실|3F 기악실 · 실습실 · 학습실 · KSIB 스튜디오|4F 방송제작실 · 영상편집·녹음실 · 예비교사자료실|5F 사진·영상 스튜디오 · 디자인 실습실 · 공연실습실 · PC실',
      'CPR'
    ),
    place(
      'c1',
      '경상학관',
      'study',
      '강의실 · 취업상담실',
      [-23, 52],
      [-16.5, 57.5],
      g[3],
      4,
      'brick',
      'B1 시설팀 작업실|1F 113호 학부·학과 행정실 · 강당 · 블루포트 카페(BLUEPOT) · E-BIZ 카페 · CU 편의점|2F 멀티미디어 강의실 · 취업상담실 · 비즈니스영어 학습방|3F 교수연구실 · 학습실 · 트랙실|4F 아고라 강의실 · 실습실',
      '경영 상경'
    ),
    place(
      'c5',
      '의료공학관',
      'study',
      '강의실 · 공학 실습실',
      [95, -9],
      [82, -4.7],
      g[8],
      5,
      'brick',
      'B1 무도장 · 의료공학강당 · 제도실|1F 의140호 학부·학과 행정실 · 3D프린터실 · 설계실 · 창의발전소 · CU 편의점|2F 산학협력단 · 강의실 · 소방특성화실 · IoT Lab|3F 뷰티아트실 · GMP실습실 · 코스메틱 실습 공간|4F 영상실험실 · 대학원실 · 분석기기실|5F 심리상담 실습실 · 개인상담실 · 미술치료실 · 공동훈련센터',
      '공대 공학관 의공학관'
    ),
    place(
      'c6',
      '산학협력관',
      'study',
      '산학협력단 · 학생창업공간',
      [87, -38],
      [85, -31.8],
      g[7],
      5,
      'brick',
      'B1 입주기업|1F 환경시험 평가실 · 시제품 제작 · 입주기업|2F 201호 창업보육센터 · 산학협력단 · 학생창업공간 · 대회의실|3F 강의실 · 실습실 · 입주기업|4F 429호 학부·학과 행정실 · 이노카페 · PBL실|5F 교수연구실 · 공무원준비반 · HAM박물관 · 군사과학연구소'
    ),
    place(
      'c7',
      '콘서트홀',
      'sport',
      '대형 공연장 · 창업동아리실',
      [48, -7],
      [35.7, -6.4],
      g[6],
      3,
      'concert',
      '1F 창업동아리실 · 산업디자인센터 · 공동활용장비센터 · 그래픽디자인실 · 실사출력실',
      '강당 공연 문화'
    ),
    place(
      'c8',
      '매직센터',
      'study',
      '로봇교육 · 푸드테크 연구 · 인성관',
      [44, -41],
      [44.6, -36],
      [
        [33, -44],
        [56, -46],
        [56.5, -38.5],
        [33.5, -37],
      ],
      4,
      'stone',
      'B1 층별 시설 미확인|1F 3D제조혁신실 · K-방위산업지원센터 · 글로컬인재양성센터 · 강당|2F 로봇교육실 · 합성환경실험실 · 시뮬레이션 강의실|3F 스마트푸드테크 글로컬실증지원센터 · 국방전략발전연구센터 · 민군겸용데이터센터|4F 힐링존',
      '기숙사 생활관 이노비전센터'
    ),
    place(
      'c13',
      '건양짐나지움',
      'sport',
      '실내체육관 · 피트니스센터',
      [-71, -27],
      [-73, -12],
      g[1],
      3,
      'gym',
      'B1 피트니스센터 · GX룸 · 샤워실 · 탈의실|1F 대체육관(배드민턴) · 스쿼시장 · 선수대기실 · 회의실|3F 볼링장 · 동아리방 · 세미나실',
      '헬스장 운동 배드민턴'
    ),
    place(
      'c28',
      '봉소학사',
      'dorm',
      '인성관 · 통합행정실',
      [37, -90],
      [37, -84],
      g[12],
      5,
      'dorm',
      'B1 한솔분식 · 세탁실 · 택배보관실 · 체력단련실|1F 인성관 통합행정실 · PoDo 카페 · 우편보관함 · 사생실|2–5F 사생실',
      '생활관'
    ),
    place(
      'c9',
      '현암학사',
      'dorm',
      '인성관 · 생활상담실',
      [72, -84],
      [69, -76],
      g[10],
      6,
      'dorm',
      'B1 CU 편의점 · CUBE 무인프린터(CU 앞) · 세탁실 · 학습실|1F 관리실 · 생활상담실 · 인터넷카페 · 사생실|2–5F 사생실|6F 교원 숙소',
      '생활관'
    ),
    place(
      'c10',
      '구연학사',
      'dorm',
      '인성관 · 다목적실',
      [57, -105],
      [57.5, -99],
      g[11],
      5,
      'dorm',
      'B1 학습실 · 다목적실 · 고시실 · 세탁실 · 휴게실|1F 관리실 · 사생실 · 인터넷카페|2–5F 사생실',
      '생활관'
    ),
    place(
      'c11',
      '반야학사',
      'dorm',
      '인성관 · 시청각실',
      [7, -94],
      [7, -88],
      banya,
      4,
      'stone',
      'B1 시청각실 · 학습실|1F 관리실 · 세탁실 · 인터넷카페 · 사생실|2F 사생실|3F 사생실 · 세탁실|4F 사생실',
      '생활관'
    ),
    place(
      'c12',
      '선행화학사',
      'dorm',
      '인성관 · 체력단련실',
      [-10.65, -89.1],
      [-6.2, -87],
      seonhaenghwa,
      10,
      'tower',
      'B1 학습실 · 인터넷카페 · 세탁실 · 체력단련실|1F 관리실 · 사생실|2–10F 사생실 · 휴게실',
      '생활관'
    ),
    place(
      'c14',
      '학군단',
      'study',
      '군사교육 · 강의실',
      [-80, -75],
      [-81.4, -69.4],
      rect(-80, -75, 14, 9, 0.25),
      3,
      'brick',
      'B1 강의장 · 체육기구실|1F 학습실 · 휴게실|2F 행정실 · 전산실습실|3F 샤워실',
      'ROTC'
    ),
    place(
      'c21',
      '대운동장',
      'sport',
      '축구장 · 육상 트랙',
      [-112, 31],
      [-92, 32],
      rect(-112, 31, 38, 67),
      0,
      'stadium',
      '',
      '운동장 축구 잔디'
    ),
    place(
      'c15',
      '분수대',
      'outdoor',
      '건양회관 앞 휴식 공간',
      [25, 54],
      [25, 60],
      rect(25, 54, 10, 10),
      0,
      'fountain',
      '',
      '광장 공원'
    ),
    place(
      'c25',
      '정문',
      'travel',
      '캠퍼스 주 출입구',
      [14.9, 91.5],
      [15, 92],
      rect(14.9, 91.5, 11, 3, -0.39),
      0,
      'gate',
      '',
      '입구 경비실'
    ),
    place(
      'c23',
      '통학버스정류장',
      'travel',
      '서문 옆 통학버스 승강장',
      [-121, 66],
      [-121, 68],
      rect(-121, 66, 10, 2),
      0,
      'bus',
      '',
      '셔틀버스 버스정류소'
    ),
    place('c26', '동문', 'travel', '동쪽 출입구', [133, -26], [133, -26], rect(133, -26, 5, 2), 0, 'entry'),
    place(
      'c27',
      '서문',
      'travel',
      '통학버스 출입구',
      [-146, 69],
      [-146, 69],
      rect(-146, 69, 5, 2),
      0,
      'entry',
      '',
      '후문'
    ),
    place(
      'c16',
      '풋살경기장',
      'sport',
      '인조잔디 풋살장',
      [82, -57],
      [75, -57],
      rect(82, -57, 11, 18, -0.05),
      0,
      'pitch',
      '',
      '풋살장 축구장'
    ),
    place('c19', '농구장', 'sport', '야외 농구 코트', [-36, -2], [-36, 3], rect(-36, -2, 16, 8), 0, 'basket'),
    place(
      'c20',
      '테니스장',
      'sport',
      '테니스 코트 2면',
      [-94, -46],
      [-87, -43],
      rect(-94, -46, 13, 25, 0.25),
      0,
      'tennis'
    ),
    place(
      'c17',
      '골프연습장',
      'sport',
      '야외 골프 연습 시설',
      [36, -55],
      [55, -54],
      rect(36, -55, 35, 13, -0.06),
      0,
      'golf'
    ),
    place(
      'c18',
      '야외학습장',
      'outdoor',
      '야외수업 · 전시 공간',
      [5, -45],
      [2, -42],
      rect(5, -45, 11, 10),
      0,
      'forum'
    ),
    place(
      'c22',
      '학군단 전용 연병장',
      'outdoor',
      '학군단 훈련 공간',
      [-120, -10],
      [-115, -4],
      rect(-120, -10, 22, 11, 0.2),
      0,
      'yard'
    ),
    place(
      'c24',
      '충남테크노파크 바이오센터',
      'study',
      '바이오 산업 지원',
      [-102, 96],
      [-100.7, 90.7],
      rect(-102, 96, 30, 8, 0.24),
      4,
      'brick'
    ),
    place(
      'c29',
      '총장공덕비',
      'outdoor',
      '김희수 총장 기념비',
      [44, 53],
      [41, 53],
      rect(44, 53, 5, 5),
      0,
      'monument'
    ),
  ];
  // Keep the numbers stable so corrections can refer to an earlier map export.
  const walk = (walkId, points) => ({ ...road(1.65, points), walkId });
  const roads = [
    ...[0, 2, 3, 4, 5, 6, 7, 8, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34].map((i) =>
      road(i === 3 ? 5.6 : [0, 2, 4, 8].includes(i) ? 4.2 : i >= 20 ? 2.3 : 3, r[i])
    ),
    ...[1, 10, 11, 35].map((i) => road(i === 1 ? 4 : 6.4, r[i], false)),
    walk(1, [
      [-145, 69],
      [-141, -5],
      [-131, -20],
      [-102, -58],
      [-91, -68],
      [-76, -68],
      [-75, -52],
      [-85, -49],
      [-86, -40],
    ]),
    walk(2, [
      [-92, 32],
      [-90, 9],
      [-77.71, 8.98],
    ]),
    walk(3, [
      [-92, 32],
      [-92, 60],
      [-89.16, 69.67],
    ]),
    walk(4, [
      [-92, 32],
      [-76.6, 32],
    ]),
    walk(5, [
      [-92, 32],
      [-92, 3],
      [-121, -3],
      [-141, -5],
    ]),
    walk(6, [
      [-92, 3],
      [-101, -23],
      [-87, -43],
    ]),
    walk(7, [
      [-80, -70],
      [-76, -68],
    ]),
    walk(8, [
      [-86, -40],
      [-90, -14],
      [-74.86, -7.85],
    ]),
    walk(9, [
      [-66.52, 46.48],
      [-76.5, 46.7],
    ]),
    walk(10, [
      [-6.2, -87],
      [0, -81],
      [7, -80],
      [7, -77],
    ]),
    walk(11, [
      [0, -81],
      [-8.55, -68.82],
    ]),
    walk(12, [
      [-7.48, -21.89],
      [1, -15],
      [32, -16.5],
      [38, -15],
    ]),
    walk(13, [
      [18, -15.8],
      [18, 12.8],
    ]),
    walk(14, [
      [29, -16],
      [30, 12.7],
    ]),
    walk(15, [
      [7.78, -9.78],
      [30, -10.7],
      [36, -11],
    ]),
    walk(16, [
      [-8, -40],
      [9, -41],
      [13, -32],
      [13, -30],
    ]),
    walk(17, [
      [57.3, -31.92],
      [63.29, -28.25],
    ]),
    walk(18, [
      [35.7, -6.4],
      [29.4, -6.4],
    ]),
    walk(19, [
      [65, -13],
      [65, -20],
      [70.75, -19.56],
    ]),
    walk(20, [
      [64.51, 7.72],
      [62.8, -34],
    ]),
    walk(21, [
      [85, -31.8],
      [88, -21],
    ]),
    walk(22, [
      [60.88, -70.64],
      [69, -69],
      [70, -46],
      [69, -34],
      [63, -30],
    ]),
    walk(23, [
      [11, 81],
      [25, 64],
      [25, 60],
      [18, 54],
      [25, 47],
      [37.14, 53.17],
      [25, 60],
    ]),
    walk(24, [
      [25, 47],
      [25, 38],
      [31, 33],
    ]),
    walk(25, [
      [18, 54],
      [5, 50.2],
    ]),
    walk(26, [
      [37.14, 53.17],
      [60, 47],
      [70.55, 19.41],
    ]),
    walk(27, [
      [58.79, -96.18],
      [52, -96],
      [51, -80],
    ]),
    walk(28, [
      [18, 13],
      [13, 21],
    ]),
    walk(29, [
      [31, 33],
      [36.85, 43.43],
    ]),
  ];
  return {
    key: 'ns',
    name: '논산 글로컬캠퍼스',
    address: '충청남도 논산시 대학로 121',
    originalRoads: r,
    places,
    roads,
    bounds: [
      [-149, 72],
      [-142, -8],
      [-103, -75],
      [-84, -88],
      [-57, -64],
      [-47, -23],
      [-11, -14],
      [-12, -85],
      [-32, -100],
      [0, -112],
      [37, -110],
      [44, -118],
      [77, -113],
      [96, -66],
      [146, -29],
      [131, 22],
      [87, 57],
      [16, 97],
      [-67, 136],
      [-137, 102],
    ],
    parking: [
      [-44, 13, 41, 3, -0.03],
      [-43, 84, 42, 3, -0.03],
      [-37, 35.7, 23, 3, -0.02],
      [-11, 66, 15, 3, -0.03],
      [53, 43, 15, 3, -0.28],
      [45, 16, 21, 2.5, -0.04],
      [1, -6, 3, 17, -0.02],
      [33, 3, 3, 14, -0.03],
      [89, 7, 19, 5, -0.05],
      [115, -10, 3, 21, 0.08],
      [55, 5, 11, 3, 0],
      [-122, 79, 17, 5, 0.32],
    ],
    focus: [-1, -5],
    span: 308,
    depth: 207,
    angle: 0.31,
  };
}

export function daejeon() {
  // Schematic layout based on the university's Medical Campus tour.
  const places = [
    place(
      'm4',
      '죽헌정보관',
      'main',
      '대학본부 · 명곡도서관',
      [36, 13],
      [28, 21],
      [
        [19, 5],
        [51, 5],
        [51, 1],
        [59, 1],
        [59, 18],
        [19, 18],
      ],
      10,
      'stone',
      'B1 식당 · 동아리방 · 주차장|L 입학 업무 · CU 편의점 · 하나은행|1F 교학부 · 강의실 · 대학원|2F 도서자료실 · 실습실|3F 학습실 · 실험실습실|5F 총장실 · 회의실 · 리버럴아츠홀|6F 스튜디오 · 컴퓨터그래픽스실|7F 실습실 · 시약실|8F 의료IT공학과 학습실|9F 의공학연구실|10F 임플란트실',
      '본관 중앙도서관 학식 학생식당'
    ),
    place(
      'm0',
      '명곡의학관',
      'study',
      '의과대학 · 명곡홀',
      [43, -71],
      [36, -64],
      [
        [24, -77],
        [37, -77],
        [37, -84],
        [52, -84],
        [52, -77],
        [61, -77],
        [61, -66],
        [24, -66],
      ],
      11,
      'stone',
      'B1 동아리방 · 산학연공동연구센터|1F 명곡홀 · 의과대학 행정실 · 학생상담센터|2F 명곡의과학연구소|3F 전용 강의실 · 학습실|5F 전용 강의실 · 학습실|6–7F 시뮬레이션센터|8F 병리학 실습 공간|9F 생화학교실 · 미생물학교실|10F 해부학교실 · 가상해부실|11F 해부실습실',
      '의대 강당 식당 카페'
    ),
    place(
      'm10',
      '간호학관',
      'study',
      '간호대학 · 간호학사',
      [53, -46],
      [44, -46],
      [
        [46, -61],
        [58, -61],
        [58, -38],
        [46, -38],
        [46, -40],
        [38, -40],
        [38, -44],
        [46, -44],
      ],
      16,
      'tower',
      '1F 행정실 · 강당 · 편의점|2F 전산실습실 · 강의실|3F 강의실 · PBL실|5F 기본간호실습실|6F 학생회실 · 시뮬레이션실습실|7F 국시실 · 전문간호실습실|8–16F 간호학사',
      '간호학과 간호대 기숙사 인성관 생활관'
    ),
    place(
      'm2',
      '의과학관',
      'study',
      '보건의료 · 융합교육',
      [32, -13],
      [30, -5],
      rect(32, -13, 28, 12),
      7,
      'stone',
      '',
      '보건학관'
    ),
    place(
      'm13',
      'L보건학관',
      'study',
      '의과학계열 · 실습실',
      [41, 43],
      [30, 52],
      rect(41, 43, 42, 14),
      8,
      'stone',
      '',
      '엘보건학관 보건의료'
    ),
    place(
      'm16',
      '건양사이버대학교',
      'study',
      '강의실 · 국제회의실',
      [45, 72],
      [35, 63],
      [
        [26, 65],
        [63, 65],
        [63, 78],
        [26, 78],
      ],
      6,
      'stone',
      '',
      '스튜디오 세미나'
    ),
    place(
      'm1',
      '담곡학사',
      'dorm',
      '인성관 · PoDo 카페',
      [59, -28],
      [52, -28],
      rect(59, -28, 9, 12),
      16,
      'tower',
      'B1 체력단련실 · 세탁실|1F 행정실 · 카페 · 우편보관실|2–15F 사생실',
      '생활관'
    ),
    place(
      'm3',
      '청림학사',
      'dorm',
      '인성관 · 학습실',
      [57, -9],
      [51, -9],
      rect(57, -9, 9, 12),
      16,
      'tower',
      'B1 체력단련실 · 세탁실|1F 행정실 · 학습실 · 택배보관실|2–15F 사생실',
      '생활관'
    ),
    place(
      'm8',
      '건양대학교병원',
      'medical',
      '대학병원 · 본관',
      [-18, -40],
      [-35, -28],
      [
        [-49, -46],
        [-36, -46],
        [-36, -54],
        [-26, -54],
        [-26, -46],
        [2, -46],
        [2, -30],
        [-11, -30],
        [-11, -24],
        [-25, -24],
        [-25, -30],
        [-49, -30],
      ],
      10,
      'hospital',
      '',
      '건양대병원 구병원 본원'
    ),
    place(
      'm11',
      '건양대학교 새병원',
      'medical',
      '진료센터 · 검진센터',
      [-21, -6],
      [-40, 3],
      rect(-21, -6, 54, 14),
      9,
      'hospital',
      'B1 스포츠의학센터 · 재활치료실|1F 소아청소년센터 · 신경과 · 재활의학과|2F 종합검진 · 일반검진 · 안센터|3F 성형외과 · 피부과',
      '건양대병원 신관 신병원'
    ),
    place(
      'm9',
      '건양대병원 암센터',
      'medical',
      '암 진료 · 검사',
      [7, -31],
      [11, -23],
      rect(7, -31, 9, 14),
      6,
      'hospital'
    ),
    place(
      'm7',
      '건양대병원 장례식장',
      'medical',
      '장례 시설',
      [-30, -70],
      [-30, -62],
      rect(-30, -70, 21, 12, -0.48),
      3,
      'stone'
    ),
    place(
      'm6',
      '건양학원 본관',
      'main',
      '법인사무국 · 행정팀',
      [5, -68],
      [5, -62],
      rect(5, -68, 23, 9),
      4,
      'classic'
    ),
    place(
      'm15',
      '인당관',
      'dorm',
      '병원 교직원 숙소',
      [-4, -54],
      [4, -54],
      rect(-4, -54, 13, 9),
      10,
      'tower'
    ),
    place(
      'm14',
      '통학버스정류장',
      'travel',
      '통학버스 승강장',
      [4, 74],
      [4, 70],
      rect(4, 74, 21, 4),
      0,
      'bus',
      '',
      '셔틀버스 버스정류소'
    ),
    place(
      'm5',
      '건양대학교 부속 유치원',
      'life',
      '영유아 보육 시설',
      [-68, 20],
      [-59, 20],
      rect(-68, 20, 14, 14),
      3,
      'brick',
      '',
      '어린이집'
    ),
  ];
  const roads = [
    road(6, [
      [-56, 101],
      [-56, -53],
      [-52, -59],
      [19, -59],
    ]),
    road(5, [
      [-90, 31],
      [66, 31],
    ]),
    road(4, [
      [15, -59],
      [15, 90],
    ]),
    road(4, [
      [-90, -20],
      [15, -20],
    ]),
    road(
      8,
      [
        [-84, 190],
        [-84, -94],
        [-44, -120],
        [120, -147],
      ],
      false
    ),
    road(
      6,
      [
        [70, -120],
        [70, 98],
        [44, 103],
        [-84, 112],
        [-140, 116],
      ],
      false
    ),
    ...[
      [
        [-56, 7],
        [15, 7],
      ],
      [
        [-56, 66],
        [15, 66],
      ],
      [
        [15, 58],
        [66, 58],
      ],
      [
        [66, 75],
        [66, -63],
        [15, -63],
        [15, -59],
      ],
      [
        [35, -63],
        [35, -23],
        [15, -23],
      ],
      [
        [35, -28],
        [50, -28],
      ],
      [
        [50, -28],
        [50, 0],
        [15, 0],
      ],
      [
        [15, 24],
        [66, 24],
      ],
      [
        [8, -59],
        [8, -42],
        [15, -42],
      ],
      [
        [-56, -34],
        [-49, -34],
      ],
      [
        [-56, 20],
        [-29, 20],
        [-29, 7],
      ],
      [
        [-33, 31],
        [-33, 66],
      ],
      [
        [-3, 31],
        [-3, 66],
      ],
      [
        [50, 0],
        [62, 0],
        [62, 24],
      ],
      [
        [33, 31],
        [33, 24],
      ],
    ].map((path) => road(2.1, path)),
  ];
  return {
    key: 'dj',
    name: '대전 메디컬캠퍼스',
    address: '대전광역시 서구 관저동로 158',
    places,
    roads,
    bounds: [
      [-80, -71],
      [-35, -96],
      [68, -96],
      [69, 96],
      [-80, 109],
    ],
    parking: [
      [-43, 48, 18, 28, 0],
      [-18, 48, 22, 27, 0],
      [-6, 18, 29, 14, 0],
      [-43, 15, 16, 11, 0],
      [-65, -47, 12, 39, 0],
      [40, 27, 28, 2, 0],
      [-29, 81, 36, 12, 0],
    ],
    focus: [-5, 1],
    span: 235,
    depth: 174,
    angle: 0.42,
  };
}
