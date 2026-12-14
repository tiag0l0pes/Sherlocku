import { Fingerprint } from 'lucide-react'
import type { Person } from '../engine/model'

const palettes = [
  ['#ddd9ca', '#4f5447', '#b98966', '#32342c'], ['#edddc5', '#865d37', '#d2a27a', '#503329'],
  ['#d3dfd1', '#456454', '#a16b4b', '#302827'], ['#e7d9de', '#675369', '#e1ae88', '#6c4938'],
  ['#e6d9cd', '#76564e', '#925840', '#332827'], ['#dce2e6', '#496272', '#c38f6c', '#513d34'],
  ['#e7e0b9', '#5c6340', '#e0b391', '#76583d'], ['#e2ced0', '#823e40', '#b8785e', '#392b2c'],
]

export function Avatar({ person }: { person: Person }) {
  if (person.role === 'victim') return <span className="avatar victim-avatar" aria-hidden="true"><Fingerprint /></span>
  const [paper, jacket, skin, hair] = palettes[((person.avatar % palettes.length) + palettes.length) % palettes.length]
  const long = person.gender === 'female'
  const glasses = person.avatar % 3 === 1
  return <span className="avatar" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none">
    <path d="M0 0h48v48H0z" fill={paper} />
    <path d="M2 41h44M2 36h44M2 31h44M2 26h44M2 21h44M2 16h44M2 11h44M2 6h44" stroke={jacket} strokeOpacity=".13" />
    {long && <path d="M13 21c-1-9 4-15 11-15 8 0 12 6 12 16l2 15H11z" fill={hair} />}
    <path d="M5 48c1-10 7-14 15-15h8c8 1 14 5 15 15" fill={jacket} />
    <path d="M20 28h8v8l-4 4-4-4z" fill={skin} stroke={hair} strokeWidth=".7" />
    <path d="M17 33l7 7-5 3-4-8m16-2l-7 7 5 3 4-8" fill={paper} />
    <path d="M15 19c0-7 4-11 9-11s9 4 9 11v5c0 6-5 10-9 10s-9-4-9-10z" fill={skin} stroke={hair} strokeWidth=".8" />
    <path d={long ? 'M14 24c-4-11 3-18 10-18 8 0 12 6 10 16-2-2-5-7-6-10-3 5-9 7-14 8z' : 'M14 23c-3-7-2-13 3-15 4-3 12-3 16 2 3 3 2 7 1 11-2-1-3-5-4-7-7 4-12 2-14 2z'} fill={hair} />
    <path d="M19 22h1m8 0h1m-7 6c1 1 3 1 4 0" stroke={hair} strokeWidth="1.25" strokeLinecap="round" />
    {glasses && <path d="M16 20h6v4h-6zm10 0h6v4h-6zm-4 1h4" stroke={hair} strokeWidth=".8" />}
  </svg></span>
}
