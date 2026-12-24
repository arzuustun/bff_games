import { useGame } from '../lib/hooks'
import {
  NIGHT_ASK,
  ROLE_NAMES,
  ROLE_NOTES,
  type Role,
  type Winner,
  dealRoles,
  nightTargets,
  resolveNight,
  vampireCount,
  winnerOf,
  winners,
} from '../lib/vampire'
import { useApp } from '../store'
import { Choices, Go, Panel, PassPhone, RoundEnd, TopBar } from '../ui'

interface State {
  phase: 'setup' | 'cards' | 'night' | 'day' | 'verdict' | 'end'
  roles: Role[]
  alive: boolean[]
  picks: (number | null)[]
  at: number
  shown: boolean
  night: number
  victim: number | null
  /** Köyün seçimi; -1: kimse */
  accused: number | null
  winner: Winner | null
}

const initial = (): State => ({
  phase: 'setup',
  roles: [],
  alive: [],
  picks: [],
  at: 0,
  shown: false,
  night: 1,
  victim: null,
  accused: null,
  winner: null,
})

export default function Vampire() {
  const { players, addScore } = useApp()
  const [g, update] = useGame('vampire', initial)
  const vampires = g.roles.flatMap((r, i) => (r === 'vampire' ? [players[i].name] : []))

  const start = () => {
    const roles = dealRoles(players.length)
    update({
      ...initial(),
      phase: 'cards',
      roles,
      alive: roles.map(() => true),
      picks: roles.map(() => null),
    })
  }

  /** Oyun bittiyse puanları yazar ve sonucu gösterir */
  const settle = (alive: boolean[]) => {
    const winner = winnerOf(g.roles, alive)
    if (winner) {
      const { who, points } = winners(g.roles, winner)
      addScore(who, points)
    }
    return winner
  }

  const toNight = () =>
    update((d) => {
      d.phase = 'night'
      d.at = d.alive.indexOf(true)
      d.shown = false
      d.picks = d.alive.map(() => null)
      d.accused = null
    })

  /** Gece sıradaki canlıya geçer; herkes bitince sabah olur */
  const nextAtNight = () => {
    const next = g.alive.findIndex((a, i) => a && i > g.at)
    if (next >= 0)
      return update((d) => {
        d.at = next
        d.shown = false
      })
    const victim = resolveNight(g.roles, g.alive, g.picks)
    const alive = g.alive.map((a, i) => a && i !== victim)
    const winner = settle(alive)
    update((d) => {
      d.victim = victim
      d.alive = alive
      d.winner = winner
      d.phase = winner ? 'end' : 'day'
    })
  }

  const hang = () => {
    const alive = g.alive.map((a, i) => a && i !== g.accused)
    const winner = settle(alive)
    update((d) => {
      d.alive = alive
      d.winner = winner
      d.phase = 'verdict'
    })
  }

  switch (g.phase) {
    case 'setup': {
      const n = players.length
      return (
        <>
          <TopBar safe title="Vampir Köylü" />
          <Panel>
            <h3>{n} kişilik köy</h3>
            <p>
              {vampireCount(n)} vampir, 1 doktor{n >= 5 ? ', 1 falcı' : ''}, {n - vampireCount(n) - (n >= 5 ? 2 : 1)} köylü.
            </p>
            <p>
              Anlatıcı telefon, herkes oynar. Gece telefon sırayla herkese gider ve herkes bir isim seçer, böylece kimse belli
              olmaz.
            </p>
            <p>Köy bütün vampirleri bulursa kazanır. Vampirlerin sayısı kalanlara eşitlenirse vampirler kazanır.</p>
          </Panel>
          <Go t="start" onClick={start}>
            Rolleri dağıt
          </Go>
        </>
      )
    }
    case 'cards': {
      const role = g.roles[g.at]
      return (
        <>
          <TopBar title={`${g.at + 1}/${players.length} kişi`} />
          {!g.shown ? (
            <PassPhone
              to={players[g.at].name}
              note="Ekrana senden başkası bakmasın."
              onReady={() => update((d) => void (d.shown = true))}
            />
          ) : (
            <Panel center>
              <p>{players[g.at].name}, rolün</p>
              <h2>{ROLE_NAMES[role]}</h2>
              <p>{ROLE_NOTES[role]}</p>
              {role === 'vampire' && vampires.length > 1 && <p>Vampirler: {vampires.join(', ')}</p>}
              <Go
                t="next"
                onClick={() => {
                  if (g.at + 1 >= players.length) return toNight()
                  update((d) => {
                    d.shown = false
                    d.at++
                  })
                }}
              >
                Gizle ve devret
              </Go>
            </Panel>
          )}
        </>
      )
    }
    case 'night': {
      const role = g.roles[g.at]
      const picked = g.picks[g.at]
      const mates = g.picks.flatMap((p, i) =>
        role === 'vampire' && i !== g.at && g.roles[i] === 'vampire' && p != null
          ? [`${players[i].name}: ${players[p].name}`]
          : [],
      )
      return (
        <>
          <TopBar title={`${g.night}. gece`} />
          {!g.shown ? (
            <PassPhone
              to={players[g.at].name}
              note="Köy uyuyor. Ekrana senden başkası bakmasın."
              onReady={() => update((d) => void (d.shown = true))}
            />
          ) : (
            <>
              <Panel center>
                <p>{ROLE_NAMES[role]}</p>
                <h3>{NIGHT_ASK[role]}</h3>
                {mates.length > 0 && <p>Diğer vampirin seçimi: {mates.join(', ')}</p>}
                {role === 'seer' && picked != null && (
                  <h2>
                    {players[picked].name} {g.roles[picked] === 'vampire' ? 'vampir' : 'vampir değil'}
                  </h2>
                )}
              </Panel>
              <Choices
                t="target"
                value={picked}
                options={nightTargets(g.roles, g.alive, g.at).map((i) => ({
                  value: i,
                  label: players[i].name,
                  // Falcı tek kişiye bakabilir
                  disabled: role === 'seer' && picked != null,
                }))}
                onPick={(i) => update((d) => void (d.picks[d.at] = i))}
              />
              <Go t="next" disabled={picked == null} onClick={nextAtNight}>
                Gizle ve devret
              </Go>
            </>
          )}
        </>
      )
    }
    case 'day': {
      const alive = players.flatMap((p, i) => (g.alive[i] ? [{ value: i, label: p.name }] : []))
      return (
        <>
          <TopBar title={`${g.night}. gün`} />
          <Panel center>
            <p>Sabah oldu</p>
            <h2>{g.victim == null ? 'Kimse ölmedi' : `${players[g.victim].name} öldü`}</h2>
            <p>Tartışın, sonra köyün kimi astığını seçin. Ölenler konuşamaz.</p>
          </Panel>
          <Choices
            t="accuse"
            value={g.accused}
            options={[...alive, { value: -1, label: 'Kimseyi asma' }]}
            onPick={(i) => update((d) => void (d.accused = i))}
          />
          <Go t="judge" disabled={g.accused == null} onClick={hang}>
            {g.accused == null ? 'Bir seçim yapın' : 'Kararı onayla'}
          </Go>
        </>
      )
    }
    case 'verdict': {
      const who = g.accused != null && g.accused >= 0 ? g.accused : null
      return (
        <>
          <TopBar title="Karar" />
          <Panel center>
            <p>{who == null ? 'Köy kimseyi asmadı' : players[who].name}</p>
            <h2>{who == null ? 'Gece yaklaşıyor' : g.roles[who] === 'vampire' ? 'Vampirdi!' : 'Vampir değildi'}</h2>
          </Panel>
          <Go
            t="next"
            onClick={() => {
              if (g.winner) return update((d) => void (d.phase = 'end'))
              update((d) => void d.night++)
              toNight()
            }}
          >
            {g.winner ? 'Sonucu göster' : 'Gece olsun'}
          </Go>
        </>
      )
    }
    case 'end':
      return (
        <>
          <TopBar safe title="Sonuç" />
          <Panel center>
            <h2>{g.winner === 'village' ? 'Köy kazandı' : 'Vampirler kazandı'}</h2>
            <p>{g.winner === 'village' ? 'Vampir olmayan herkese +1 puan' : 'Vampirlere +3 puan'}</p>
            {players.map((p, i) => (
              <p key={p.name} className={g.alive[i] ? undefined : 'dead'}>
                {p.name}: <b>{ROLE_NAMES[g.roles[i]]}</b>
              </p>
            ))}
          </Panel>
          <RoundEnd again="Yeni köy" onAgain={start} />
        </>
      )
  }
}
