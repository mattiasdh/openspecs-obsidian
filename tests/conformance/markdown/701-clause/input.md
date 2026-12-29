---
spec_format: '1.0'
id: aa:12
scheme: AA
edition: '1'
code: '12.1'
title: Chape
lang: fr
main_lang: fr
classifications:
- 'SfB: (43)'
---

## Description {#scope}

Fourniture et pose d'une chape. ^b1

## Matériaux {#materials}

### Caractéristiques générales {#materials.general}

Le liant est {choice#c1: o1=du ciment* | o2=du sulfate de calcium}. ^b2

:::variant#v1 label="Adhérente" default

La chape adhère à la dalle. ^b3

:::

:::variant#v2 label="Flottante"

La chape repose sur un isolant de {fill#f1: épaisseur | unit=mm}. ^b4

:::

- {prop#p1: Résistance | op=>= | value=20 | unit=N/mm² | std=NBN EN 13813} ^b5
- Réaction au feu : A1<sub>fl</sub>. ^b6

| Local | Épaisseur |
| --- | --- |
| Hall | {fill#f2: épaisseur \| unit=mm} |

^b7

![Coupe](media/coupe.png) ^b8

## Exécution / mise en œuvre {#execution}

> [!warning] Séchage
> Voir [[CCTB 31.12.2#^b2]]. ^b9

:::optional#x1

Un treillis est posé. ^b10

:::
