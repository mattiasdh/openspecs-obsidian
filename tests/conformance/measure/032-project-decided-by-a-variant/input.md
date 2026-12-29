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

:::variant#v1 label="A" default

Un. ^b11

:::

:::variant#v2 label="B" sel

Deux. ^b12

:::

## Mesurage {#measure}

- {measure#m1: Surface nette | unit=m2 | nature=QF} ^b1
- {measure#m2: Volume net | unit=m3 | nature=QP | when=v1} ^b2
- {measure#m3: Longueur | unit=m | nature=QF | when=v2} ^b3
