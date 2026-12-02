import type { Locale } from '@/lib/i18n/routing';

export type HussExampleId = 'car-portrait' | 'gym-dumbbells' | 'gym-ai-remix' | 'cosplay-dance' | 'station-dance';
export type HussExample = {
  id: HussExampleId;
  video: string;
  poster: string;
  source: string;
  author: string;
  kind: 'trend' | 'remix';
  contentHash: string;
};

// 公开样片已逐条核验并保留来源哈希；不把转载当作独立案例。
export const hussExamples: readonly HussExample[] = [
  {
    "id": "car-portrait",
    "source": "https://makememe.video/huss-huss-huss-ai",
    "author": "@jaquelinearagonn",
    "kind": "trend",
    "video": "/templates/huss-huss-huss/examples/car-portrait.mp4",
    "poster": "/templates/huss-huss-huss/examples/car-portrait.jpg",
    "contentHash": "ef7254587df7dc1a90ebc58312255dd8a9d3bcff961822ebdc714a0aa1e43285"
  },
  {
    "id": "gym-dumbbells",
    "source": "https://makememe.video/huss-huss-huss-ai",
    "author": "@wiilliamli",
    "kind": "trend",
    "video": "/templates/huss-huss-huss/examples/gym-dumbbells.mp4",
    "poster": "/templates/huss-huss-huss/examples/gym-dumbbells.jpg",
    "contentHash": "391c4897f2817d97a4793ec1c5cb9959d96cb8adde9ca9ca02421cf0ef9f4992"
  },
  {
    "id": "gym-ai-remix",
    "source": "https://husshusshuss.app/",
    "author": "HussHussHuss.app",
    "kind": "remix",
    "video": "/templates/huss-huss-huss/examples/gym-ai-remix.mp4",
    "poster": "/templates/huss-huss-huss/examples/gym-ai-remix.webp",
    "contentHash": "992ea3fa2f81d1497fb1e092f2125c8b8e74030876dbdadfd1cabb8e2a6e759f"
  },
  {
    "id": "cosplay-dance",
    "source": "https://viralremix.org/huss-huss-huss-dance",
    "author": "@upminaa.cos",
    "kind": "trend",
    "video": "/templates/huss-huss-huss/examples/cosplay-dance.mp4",
    "poster": "/templates/huss-huss-huss/examples/cosplay-dance.webp",
    "contentHash": "3c46b779fd6d5784deae179866e90aebaba55416202cc99aaf092555e7e5b208"
  },
  {
    "id": "station-dance",
    "source": "https://viralremix.org/huss-huss-huss-dance",
    "author": "@jaquelinearagonn",
    "kind": "trend",
    "video": "/templates/huss-huss-huss/examples/station-dance.mp4",
    "poster": "/templates/huss-huss-huss/examples/station-dance.webp",
    "contentHash": "d0519f13b88239443adebfd4a6ff2e6e4b1ac6f40e79b9dd1ccd0f73da7cd192"
  }
];

type HussExamplesCopy = {
  kicker: string;
  title: string;
  description: string;
  disclosure: string;
  watch: string;
  source: string;
  unavailable: string;
  kinds: Record<HussExample['kind'], string>;
  clips: Record<HussExampleId, { title: string; description: string }>;
};

const copy: Record<Locale, HussExamplesCopy> = {
  en: {
    kicker: 'The trend, in five scenes', title: 'See how others say “Huss”.',
    description: 'From the front seat to the gym and the dance floor: play five examples found across the web.',
    disclosure: 'These clips come from the credited creators and publishers, not MigosAI. They show different interpretations of the trend. The generator above creates the fixed car-seat scene; these examples do not change its setting or choreography.',
    watch: 'Play example', source: 'Source', unavailable: 'Open the source to watch',
    kinds: { trend: 'Creator reference', remix: 'Publisher’s character remix' },
    clips: {
      'car-portrait': { title: 'Front-seat attitude', description: 'A woman delivers the car-seat lip sync with expressive looks and hand gestures.' },
      'gym-dumbbells': { title: 'Dumbbells on the beat', description: 'A gym performance pairs the familiar refrain with a pair of dumbbells.' },
      'gym-ai-remix': { title: 'A new face in the gym', description: 'HussHussHuss.app showcases this woman in a dark T-shirt as a character-replacement example.' },
      'cosplay-dance': { title: 'Blue Lock cosplay', description: 'A football-inspired cosplay turns the sound into an indoor solo dance.' },
      'station-dance': { title: 'Platform dance', description: 'A different take from @jaquelinearagonn moves the performance to a station platform.' },
    },
  },
  'zh-TW': {
    kicker: '五個場景，看懂這股風潮', title: '看看大家怎麼演「Huss」。',
    description: '從車內、健身房到舞步，播放這五支在網路上找到的案例。',
    disclosure: '這些影片來自標示的創作者與網站，並非 MigosAI 成片，用來展示這個梗的不同演繹。上方產生器使用固定車內場景，播放案例不會切換生成場景或舞步。',
    watch: '播放案例', source: '來源', unavailable: '前往來源觀看',
    kinds: { trend: '創作者參考影片', remix: '站方換人示例' },
    clips: {
      'car-portrait': { title: '前座的態度', description: '女生坐在車內對嘴，用眼神與手勢帶出表演的情緒。' },
      'gym-dumbbells': { title: '跟著節拍舉啞鈴', description: '健身房表演搭配一對啞鈴，呼應熟悉的重複句。' },
      'gym-ai-remix': { title: '健身房裡換個主角', description: 'HussHussHuss.app 展示的深色 T 恤女生換人版本。' },
      'cosplay-dance': { title: 'Blue Lock 角色扮演', description: '足球風格的角色服，搭配室內獨舞，演繹同一段聲音。' },
      'station-dance': { title: '站台上的舞步', description: '@jaquelinearagonn 的另一種演繹，把表演場景移到站台。' },
    },
  },
  ko: {
    kicker: '다섯 장면으로 보는 트렌드', title: '다른 사람들의 “Huss”를 만나보세요.',
    description: '차 안부터 헬스장과 춤까지, 웹에서 찾은 다섯 가지 사례를 재생해 보세요.',
    disclosure: '이 영상은 표시된 크리에이터와 사이트의 콘텐츠이며 MigosAI 생성 결과가 아닙니다. 같은 트렌드를 다르게 표현한 참고 자료입니다. 위 생성기는 고정된 차량 장면을 만들며 사례 재생으로 배경이나 안무가 바뀌지 않습니다.',
    watch: '사례 재생', source: '출처', unavailable: '출처에서 보기',
    kinds: { trend: '크리에이터 참고 영상', remix: '사이트의 인물 교체 예시' },
    clips: {
      'car-portrait': { title: '앞좌석의 자신감', description: '차 안에서 여성이 눈빛과 손짓으로 립싱크의 분위기를 살립니다.' },
      'gym-dumbbells': { title: '비트에 맞춘 덤벨', description: '헬스장에서 덤벨 한 쌍으로 익숙한 후렴의 리듬을 표현합니다.' },
      'gym-ai-remix': { title: '헬스장의 새로운 주인공', description: 'HussHussHuss.app이 소개하는 짙은 티셔츠를 입은 여성의 인물 교체 버전입니다.' },
      'cosplay-dance': { title: 'Blue Lock 코스프레', description: '축구에서 영감을 받은 코스프레와 실내 솔로 댄스로 같은 음원을 표현합니다.' },
      'station-dance': { title: '승강장 댄스', description: '@jaquelinearagonn의 또 다른 버전은 무대를 역 승강장으로 옮깁니다.' },
    },
  },
  ja: {
    kicker: '5つのシーンで見るトレンド', title: 'みんなの「Huss」を見てみよう。',
    description: '車内からジム、ダンスまで。ウェブで見つけた5本の作例を再生できます。',
    disclosure: 'これらは記載されたクリエイターやサイトの動画であり、MigosAIの生成結果ではありません。同じトレンドのさまざまな表現を紹介しています。上のジェネレーターは固定の車内シーンを作成し、作例の再生によって背景や振り付けは変わりません。',
    watch: '作例を再生', source: '出典', unavailable: '出典で視聴する',
    kinds: { trend: 'クリエイターの参考動画', remix: '掲載サイトの人物置換例' },
    clips: {
      'car-portrait': { title: 'フロントシートの表情', description: '車内の女性が、視線と手の動きでリップシンクに表情を添えます。' },
      'gym-dumbbells': { title: 'ビートに合わせたダンベル', description: 'ジムでダンベルを使い、なじみのフレーズのリズムを表現します。' },
      'gym-ai-remix': { title: 'ジムの新しい主役', description: 'HussHussHuss.appが紹介する、濃色のTシャツを着た女性への人物置換例です。' },
      'cosplay-dance': { title: 'Blue Lock コスプレ', description: 'サッカーをモチーフにしたコスプレで、同じ音源を室内ソロダンスに。' },
      'station-dance': { title: 'ホームで踊る', description: '@jaquelinearagonnの別バージョンでは、パフォーマンスの舞台が駅のホームに変わります。' },
    },
  },
  fr: {
    kicker: 'La tendance en cinq scènes', title: 'À chacun son « Huss ».',
    description: 'En voiture, à la salle ou en dansant : découvrez cinq exemples trouvés sur le web.',
    disclosure: 'Ces vidéos proviennent des créateurs et sites cités, pas de MigosAI. Elles illustrent différentes interprétations de la tendance. Le générateur ci-dessus produit la scène fixe en voiture ; lire un exemple ne change ni son décor ni sa chorégraphie.',
    watch: 'Lire cet exemple', source: 'Source', unavailable: 'Voir sur le site source',
    kinds: { trend: 'Référence de créateur', remix: 'Personnage remplacé par le site' },
    clips: {
      'car-portrait': { title: 'Du caractère en voiture', description: 'Une femme joue le playback en voiture avec des regards expressifs et des gestes de la main.' },
      'gym-dumbbells': { title: 'Des haltères en rythme', description: 'Une performance à la salle accompagne le refrain familier avec une paire d’haltères.' },
      'gym-ai-remix': { title: 'Un nouveau visage à la salle', description: 'HussHussHuss.app présente cette femme en t-shirt foncé comme un exemple de remplacement de personnage.' },
      'cosplay-dance': { title: 'Cosplay Blue Lock', description: 'Un cosplay inspiré du football transforme le son en danse solo en intérieur.' },
      'station-dance': { title: 'Danse sur le quai', description: 'Dans une autre version, @jaquelinearagonn déplace la performance sur un quai de gare.' },
    },
  },
  es: {
    kicker: 'La tendencia en cinco escenas', title: 'Cada persona tiene su «Huss».',
    description: 'Del coche al gimnasio y al baile: reproduce cinco ejemplos encontrados en la web.',
    disclosure: 'Estos vídeos pertenecen a los creadores y sitios citados, no son resultados de MigosAI. Muestran distintas interpretaciones de la tendencia. El generador de arriba crea la escena fija dentro del coche; reproducir un ejemplo no cambia el escenario ni la coreografía.',
    watch: 'Reproducir ejemplo', source: 'Fuente', unavailable: 'Ver en la fuente original',
    kinds: { trend: 'Referencia de un creador', remix: 'Cambio de personaje del sitio' },
    clips: {
      'car-portrait': { title: 'Actitud en el asiento delantero', description: 'Una mujer interpreta el playback dentro del coche con miradas expresivas y gestos con las manos.' },
      'gym-dumbbells': { title: 'Mancuernas al ritmo', description: 'Una actuación en el gimnasio acompaña el estribillo conocido con un par de mancuernas.' },
      'gym-ai-remix': { title: 'Una nueva cara en el gimnasio', description: 'HussHussHuss.app presenta a esta mujer con camiseta oscura como ejemplo de sustitución de personaje.' },
      'cosplay-dance': { title: 'Cosplay de Blue Lock', description: 'Un cosplay inspirado en el fútbol convierte el sonido en un baile individual en interiores.' },
      'station-dance': { title: 'Baile en el andén', description: 'En otra versión, @jaquelinearagonn lleva la actuación al andén de una estación.' },
    },
  },
};

export function getHussExamplesCopy(locale: Locale): HussExamplesCopy { return copy[locale]; }
