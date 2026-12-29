---
spec_format: "1.0"
id: demo:4711
scheme: DEMO
code: "32.10"
title: Pitched roof insulation
lang: en
---

## Materials {#materials}

The insulation is of {choice#c1 sel=o2: o1=mineral wool | o2=wood fibre*}, at least {fill#f1=160: thickness | unit=mm} thick. ^b1

- {prop#p1: Thermal conductivity | op=<= | value=0.040 | unit=W/(m.K)} ^b2
- {prop#p2: Reaction | std=EN 13501-1 | o1=A1 | o2=B<sub>fl</sub>-s1,d0} and **bold {fill#f2: x_y_z} text** ^b3
- escaped {choice#c9: o1=a\|b\} | o2=c} and \{choice#x: no} and `{choice#code: o1=a}` and {ref#EN-13171}

:::variant#v1 label="Mineral wool" default

Rolls or slabs. ^b4

:::

:::variant#v2 label="Wood fibre" sel

Slabs with tongue and groove. ^b5

- item one ^b51

:::

:::optional#x1 keep
Tight paragraph taped. ^b6
:::

| Layer | Material |
|---|---|
| Insulation | {choice#c2: o1=cork \| o2=wood fibre} |

^b7

> [!warning] Hot work
> No flame within {fill#f3: distance | unit=m}. ^b8

{++Added {fill#f4: x | unit=mm} here++} and {=+AI text+=} and [[DEMO 32.10#^b2|the roof]] H<sub>2</sub>O ~x~ ==mark==.

### Help {#help .noprint}

Hidden text.

## Measurement {#measure}

- {measure#m1: Net area insulated | unit=m2 | nature=QF} ^b9

A footnote[^1] beside {fill#f5=12: count | type=number} and [a link][site] stay. ^b10

- [ ] A task with {ref#EN-1} ^b11

[^1]: The note itself.

[site]: https://example.org
