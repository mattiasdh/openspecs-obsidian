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

## Description {#scope}

Béton {choice#c1 sel=o2: o1=léger* | o2=lourd} de {fill#f1=20: épaisseur | unit=mm}. ^b1

- {prop#p1=25: Densité | op=>= | unit=kg} ^b2
- {prop#p2 sel=o1: Classe | o1=A | o2=B} ^b3

:::variant#v1 label="Collée" default

Un. ^b4

:::

:::variant#v2 label="Clouée" sel

Deux. ^b5

:::

:::optional#x1 keep

Trois. ^b6

:::

:::optional#x2 drop

Quatre. ^b7

:::
