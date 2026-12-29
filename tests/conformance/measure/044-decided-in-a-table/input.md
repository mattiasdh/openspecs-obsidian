---
spec_format: '1.0'
id: aa:1
scheme: AA
edition: '1'
code: '1'
title: Dalle
lang: fr
main_lang: fr
project: P1
project_lot: lot-01
---

## Matériaux {#materials}

| Élément | Matière |
| --- | --- |
| Dalle | {choice#c1 sel=o2: o1=béton \| o2=bois} |

^b11

## Mesurage {#measure}

- {measure#m1: Volume net | unit=m3 | nature=QF | when=o1} ^b1
- {measure#m2: Surface nette | unit=m2 | nature=QP | when=o2} ^b2
