import { useEffect, useState } from 'react'
import { ground, Logo, Spot } from '../bits.tsx'
import { PACKS, type Cut } from '../shop.ts'
import { stageRef } from '../stage-ref.ts'

const CUTS: { cut: Cut; ground: string; on: string }[] = [{ cut: 'Thin and straight', ground: '#c9b5ff', on: '#32060c' }, { cut: 'Wavy', ground: '#0c7a45', on: '#ffffff' }, { cut: 'Wide and flat', ground: '#ff9db5', on: '#32060c' }, { cut: 'Thick and round', ground: '#9ed4fb', on: '#32060c' }]
export function About() {
  const [open, setOpen] = useState('')
  useEffect(() => { stageRef.current?.wake() }, [open])
  return (
    <>
      <section className="about">
        <h1>Húp is Vietnamese for slurping your soup</h1>
        <div className="prose"><p>Hup started in a noodle shop in Đà Nẵng that kept running out of seats. We dried the noodles, boiled the broth down to a paste and sent it home with people instead.</p><p>We still air-dry every block for nine hours. Frying takes two minutes, but then all you taste is the oil.</p></div>
      </section>
      <section className="cuts" aria-label="Noodle cuts">
        {CUTS.map(c => <button type="button" className="teeth" key={c.cut} data-over="" style={ground(c)} aria-expanded={open === c.cut} onClick={() => setOpen(open === c.cut ? '' : c.cut)}><Spot kind="cut" id={c.cut} name={`cut:${c.cut}`} data-on={open === c.cut ? 1 : 0} /><strong>{c.cut}</strong><span className="uses">{PACKS.filter(p => p.cut === c.cut).map(p => p.name).join(' and ')}</span></button>)}
      </section>
      <Foot />
    </>
  )
}
export const Lost = () => <section className="about lost"><div><h1>That page has been eaten</h1><a className="loud" href="#/shop"><span>Go to the shop</span></a></div><Spot kind="ware" id="bowl" name="lost" /></section>
export const Foot = () => (
  <footer className="foot teeth">
    <Logo />
    <nav aria-label="Footer"><a href="#/shop">Shop</a><a href="#/shop?show=vegan">Vegan ramen</a><a href="#/shop?show=table">Tableware</a><a href="#/cook">Cook</a><a href="#/about">About</a><a href="#/cart">Cart</a></nav>
    <p>© 2026 Hup Noodles</p>
  </footer>
)
