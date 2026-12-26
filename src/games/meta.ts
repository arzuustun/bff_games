import auction from '../assets/auction.svg'
import bomb from '../assets/bomb.svg'
import duo from '../assets/duo.svg'
import forehead from '../assets/forehead.svg'
import imposter from '../assets/imposter.svg'
import taboo from '../assets/taboo.svg'
import vampire from '../assets/vampire.svg'
import word from '../assets/word.svg'

export type GameId = 'auction' | 'imposter' | 'word' | 'hangman' | 'bomb' | 'taboo' | 'duo' | 'forehead' | 'vampire'
export type OnlineGameId = 'auction' | 'imposter' | 'word' | 'vampire'

export interface GameMeta {
  id: GameId
  title: string
  desc: string
  /** Adam Asmaca kendi kardan adamını çizer */
  icon?: string
  card: string
  /** body sınıfı: oyunun renkleri */
  theme: string
  min: number
  wide?: boolean
}

export const GAMES: GameMeta[] = [
  {
    id: 'auction',
    title: '20 Dolar Challenge',
    desc: 'Herkesin 20 doları var. Açık artırmada kap, en iyi listeyi kur.',
    icon: auction,
    card: 'g1',
    theme: 'd20',
    min: 2,
  },
  {
    id: 'imposter',
    title: 'Imposter Kim?',
    desc: 'Herkes kelimeyi biliyor, biri hariç. Onu konuşturup yakalayın.',
    icon: imposter,
    card: 'g2',
    theme: 'imp',
    min: 3,
  },
  {
    id: 'word',
    title: 'Kelime Bulmaca',
    desc: 'Biri gizli kelimeyi yazar, diğerleri tahmin eder.',
    icon: word,
    card: 'g3',
    theme: 'kel',
    min: 2,
  },
  {
    id: 'hangman',
    title: 'Adam Asmaca',
    desc: 'Harf harf kelimeyi bulun. Her yanlışta kardan adam biraz daha erir.',
    card: 'g4',
    theme: 'ada',
    min: 2,
  },
  { id: 'bomb', title: 'Bomba', desc: 'Cevabı söyle, telefonu devret. Elinde patlamasın.', icon: bomb, card: 'g5', theme: 'bom', min: 2 },
  { id: 'taboo', title: 'Yasak Kelime', desc: 'İki takım. Yasaklıları söylemeden anlat.', icon: taboo, card: 'g6', theme: 'yas', min: 4 },
  {
    id: 'forehead',
    title: 'Alnımda Ne Var?',
    desc: 'Telefonu alnına tut, arkadaşların anlatsın, süre bitmeden bil.',
    icon: forehead,
    card: 'g8',
    theme: 'aln',
    min: 2,
  },
  {
    id: 'vampire',
    title: 'Vampir Köylü',
    desc: 'Gece vampirler avlanır, gündüz köy karar verir. Anlatıcı telefon.',
    icon: vampire,
    card: 'g9',
    theme: 'vam',
    min: 4,
  },
  {
    id: 'duo',
    title: 'İkili',
    desc: 'Tek kişilik mantık bulmacası. Kardan adamlarla yılbaşı ağaçlarını dengele, en hızlı sen çöz.',
    icon: duo,
    card: 'g7',
    theme: 'iki',
    min: 1,
    wide: true,
  },
]

export const gameById = (id: GameId) => GAMES.find((g) => g.id === id)!

/** Herkesin kendi telefonundan oynayabildiği oyunlar */
export const ONLINE_GAMES: OnlineGameId[] = ['auction', 'imposter', 'word', 'vampire']
/** En az kişi sayısı iki biçimde de aynıdır */
export const ONLINE_MIN = Object.fromEntries(ONLINE_GAMES.map((id) => [id, gameById(id).min])) as Record<OnlineGameId, number>
