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

Avec {choice#c1 multi sel=o1,o2: o1=dalle | o2=plinthe}. ^b11

## Mesurage {#measure}

- {measure#m1: Surface nette | unit=m2 | nature=QF | when=o1 | default} ^b1
- {measure#m2: Longueur | unit=m | nature=QF | when=o2} ^b2
