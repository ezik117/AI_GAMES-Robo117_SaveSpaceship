#!/usr/bin/env python3
"""Render the original vector illustrations with librsvg and Cairo."""
import ctypes as C
import json
from pathlib import Path
import random

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'images'
R = random.Random(117)

rsvg = C.CDLL('librsvg-2.so.2')
cairo = C.CDLL('libcairo.so.2')
gobject = C.CDLL('libgobject-2.0.so.0')
P, I, D = C.c_void_p, C.c_int, C.c_double

def bind(lib, name, result, *args):
    func = getattr(lib, name)
    func.restype, func.argtypes = result, args
    return func

surface = bind(cairo, 'cairo_image_surface_create', P, I, I, I)
context = bind(cairo, 'cairo_create', P, P)
scale = bind(cairo, 'cairo_scale', None, P, D, D)
write_png = bind(cairo, 'cairo_surface_write_to_png', I, P, C.c_char_p)
destroy = bind(cairo, 'cairo_destroy', None, P)
destroy_surface = bind(cairo, 'cairo_surface_destroy', None, P)
new_svg = bind(rsvg, 'rsvg_handle_new_from_data', P, C.c_char_p, C.c_size_t, P)
render_svg = bind(rsvg, 'rsvg_handle_render_cairo', I, P, P)
unref = bind(gobject, 'g_object_unref', None, P)

DEFS = """
<linearGradient id="sky" x2=".8" y2="1"><stop stop-color="#100e2d"/><stop offset=".58" stop-color="#39224d"/><stop offset="1" stop-color="#936078"/></linearGradient>
<linearGradient id="ground" x2=".2" y2="1"><stop stop-color="#29223b"/><stop offset=".6" stop-color="#43324c"/><stop offset="1" stop-color="#5a393f"/></linearGradient>
<linearGradient id="dark" x2="1" y2="0"><stop stop-color="#101125"/><stop offset=".62" stop-color="#151328" stop-opacity=".85"/><stop offset="1" stop-color="#141229" stop-opacity="0"/></linearGradient>
<linearGradient id="ivory" x2=".33" y2="1"><stop stop-color="#fff6d5"/><stop offset=".57" stop-color="#e6e2d6"/><stop offset="1" stop-color="#988da9"/></linearGradient>
<linearGradient id="gold" x2=".73" y2="1"><stop stop-color="#fff0ab"/><stop offset=".45" stop-color="#ffbd73"/><stop offset="1" stop-color="#cf6970"/></linearGradient>
<linearGradient id="metal" x2=".4" y2="1"><stop stop-color="#9a8bb0"/><stop offset="1" stop-color="#392a56"/></linearGradient>
<linearGradient id="glass" x2=".15" y2="1"><stop stop-color="#3c5773"/><stop offset=".38" stop-color="#172941"/><stop offset="1" stop-color="#15182f"/></linearGradient>
<linearGradient id="cyan" x2=".3" y2="1"><stop stop-color="#efffff"/><stop offset=".46" stop-color="#92f7ed"/><stop offset="1" stop-color="#439ebb"/></linearGradient>
<linearGradient id="pink" x2=".2" y2="1"><stop stop-color="#ffe5fa"/><stop offset=".35" stop-color="#ec9bc8"/><stop offset="1" stop-color="#905083"/></linearGradient>
<linearGradient id="mint" x2=".2" y2="1"><stop stop-color="#dfffc5"/><stop offset=".55" stop-color="#87dbaa"/><stop offset="1" stop-color="#498292"/></linearGradient>
<linearGradient id="basalt" x2=".2" y2="1"><stop stop-color="#8d6c85"/><stop offset=".43" stop-color="#564360"/><stop offset="1" stop-color="#31253f"/></linearGradient>
<linearGradient id="flora" x2=".55" y2="1"><stop stop-color="#edb690"/><stop offset=".45" stop-color="#b97891"/><stop offset="1" stop-color="#543e63"/></linearGradient>
<radialGradient id="moon" cx=".34" cy=".3" r=".77"><stop stop-color="#ffddad"/><stop offset=".55" stop-color="#d18b93"/><stop offset="1" stop-color="#695082"/></radialGradient>
<radialGradient id="amberGlow"><stop stop-color="#ffc48d" stop-opacity=".53"/><stop offset="1" stop-color="#e6a48b" stop-opacity="0"/></radialGradient>
<radialGradient id="tealGlow"><stop stop-color="#72e4df" stop-opacity=".54"/><stop offset="1" stop-color="#65deda" stop-opacity="0"/></radialGradient>
<radialGradient id="pinkGlow"><stop stop-color="#f6aadc" stop-opacity=".33"/><stop offset="1" stop-color="#df82c8" stop-opacity="0"/></radialGradient>
<radialGradient id="shadow"><stop stop-color="#120f22" stop-opacity=".85"/><stop offset="1" stop-color="#120f22" stop-opacity="0"/></radialGradient>
<clipPath id="moonClip"><circle cx="974" cy="276" r="194"/></clipPath>
<clipPath id="fieldClip"><rect x="25" y="94" width="1230" height="570" rx="25"/></clipPath>
"""

def group(content, transform='', attrs=''):
    return f'<g transform="{transform}" {attrs}>{content}</g>'

def path(d, fill='none', stroke='none', width=1, extra=''):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round" {extra}/>'

def circle(x, y, r, fill, extra=''):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" {extra}/>'

def ellipse(x, y, rx, ry, fill, extra=''):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" {extra}/>'

def rect(x, y, w, h, rx, fill, extra=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" {extra}/>'

def save(name, width, height, body, factor=1):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}"><defs>{DEFS}</defs>{body}</svg>'.encode()
    handle = new_svg(svg, len(svg), None)
    if not handle:
        raise ValueError(f'Invalid SVG for {name}')
    surf = surface(0, width * factor, height * factor)
    ctx = context(surf)
    scale(ctx, factor, factor)
    try:
        if not render_svg(handle, ctx) or write_png(surf, str(OUT / f'{name}.png').encode()):
            raise OSError(f'Cannot render {name}')
    finally:
        destroy(ctx)
        destroy_surface(surf)
        unref(handle)

def star(x, y, r, fill, opacity=1):
    return path(f'M{x-r} {y}l{r*.8} {-r*.19} {r*.2} {-r*.81} {r*.2} {r*.81} {r*.8} {r*.19} {-r*.8} {r*.2} {-r*.2} {r*.8} {-r*.2} {-r*.8}Z',
                fill, extra=f'opacity="{opacity}"')

def badge():
    return (
        path('M50 5 89 27 89 72 50 95 11 72 11 27Z','#161f38','#96e1dc',2) +
        path('M50 14 81 32 81 68 50 86 19 68 19 32Z','none','#527781',1) +
        path('M25 65 50 23 75 65 63 60 50 39 37 60Z','#e8f9ec') +
        path('M37 65 50 56 63 65 50 74Z','#f4b77e') +
        path('M9 44H17M83 44H91M50 6V13M50 88V94','none','#f3c991',2)
    )

def robot(pose='idle', step=0, hero=False):
    foot = [0, 3, 0, -3][step]
    body = ellipse(100,156,81,32,'url(#shadow)') + ellipse(100,146,76,22,'url(#tealGlow)', 'opacity=".47"')
    edge = '#221e38'
    # Boots, articulated shoulder shells, and upper chassis.
    for x, dy in [(54,foot),(111,-foot)]:
        body += group(path('M2 3 30 0 42 10 39 26 14 33 0 26Z','url(#metal)',edge,3) +
                      path('M0 15 13 19 39 12 40 22 16 31 0 26Z','#43354f',edge,2) +
                      path('M7 10 28 6M8 22l9 2 13-4','none','#ddcbb6',1.6) +
                      path('M18 20l8-2','#96f1e7','#96f1e7',2),f'translate({x} {128+dy})')
    for x, flipped in [(41,True),(159,False)]:
        arm = (path('M3 0 14 8 18 24 13 40 0 44-12 36-11 14Z','url(#metal)',edge,3) +
               path('M3 3 15 11 13 25 3 30-10 22-9 12Z','url(#gold)',edge,2) +
               path('M-9 32 3 38 13 32','none','#c38da8',2) + circle(3,16,3,'#fff0bd'))
        mult = -1 if flipped else 1
        angle = (foot * 3 if flipped else -foot*3)
        if pose in ('collect','victory'):
            angle = 26 * mult
        body += group(arm,f'translate({x} 96) scale({mult} 1) rotate({angle})')
    body += path('M52 87Q76 75 101 78L147 88 154 116 140 139 99 151 60 138 47 115Z','url(#ivory)',edge,4)
    body += path('M51 115 69 127 101 135 137 126 151 113 140 137 101 150 62 138Z','url(#gold)',edge,2)
    body += path('M84 114 101 107 117 114 114 129 101 135 87 128Z','#302743','#6e5574',2)
    body += path('M94 118 102 114 109 118 107 126 102 129 95 125Z',
                 '#ff7885' if pose in ('hit','off') else 'url(#cyan)')
    body += path('M58 116l15 5m52 1 14-6M69 134l15 5m34 0 15-5','none','#6f5370',2)
    # Enamel helmet, antenna and layered visor.
    body += path('M128 41l5-22 15-7','none',edge,6) + path('M130 39l5-19 12-6','none','#e7c8a4',2)
    body += circle(151,11,18,'url(#tealGlow)') + circle(151,11,5,'#a7fff1','stroke="#1c2b47" stroke-width="2"')
    body += path('M48 52Q54 32 82 29L117 27Q148 28 160 47L164 75Q160 91 148 99L103 111 58 102Q42 96 40 76Z','url(#ivory)',edge,4)
    body += path('M40 65 48 45 58 39 53 64 50 88 43 91Q39 82 40 65Z','url(#gold)',edge,2)
    body += path('M150 38Q162 45 166 58L169 77 160 91 150 92 156 71Z','url(#gold)',edge,2)
    body += path('M60 55Q68 46 87 45L138 45Q152 48 153 62L149 80Q145 88 134 90L99 96 67 92Q55 89 56 77Z','url(#glass)','#332840',3)
    body += path('M62 64Q70 51 91 51L136 51Q142 52 145 55','none','#9cc8cc',2,'opacity=".59"')
    body += path('M72 95l27 4 32-4M83 35l25-2 14 1','none','#fff6dc',2)
    body += path('M49 67v11m110-21 3 11','none','#fff2a6',2)
    eyes = {'hit':'#ff879e','off':'#637792'}.get(pose,'#a8fff0')
    if pose == 'off':
        body += path('M78 74h14m25-2h14','none',eyes,3)
    elif pose == 'victory':
        body += path('M77 76q7-13 15-1m24-2q7-13 15-1','none',eyes,5)
    else:
        body += ellipse(85,73,8 if hero else 9,10,'url(#tealGlow)') + ellipse(124,70,9,11,'url(#tealGlow)')
        body += rect(79,63,12,18,5,eyes) + rect(118,60,12,19,5,eyes)
        body += rect(81,64,4,6,2,'#efffff') + rect(120,61,4,6,2,'#efffff')
    body += path('M98 79q5 5 10-1','none','#658a9a' if pose=='off' else '#adede2',2)
    if hero:
        body += path('M88 35h19m-15 3h10M60 128l8 3','none','#936b77',1)
        body += circle(138,103,2.5,'#5b4c68') + circle(68,107,2.5,'#5b4c68')
    return body

def alien(kind, attack=False, step=0):
    shell, light = ('url(#pink)','#ffd1f2') if kind == 'gunner' else ('url(#mint)','#d9ffb6')
    d = ellipse(70,111,64,22,'url(#shadow)')
    offset = 5 if step else 0
    d += path(f'M44 83 62 87 55 {103+offset} 34 {111+offset} 31 96Z M78 86 98 84 109 99 104 {111-offset} 84 {106-offset}Z',
              '#463050','#281b39',3)
    d += path('M37 78 28 64 32 54 47 58 57 68 88 64 107 61 114 76 101 91 79 100 53 94Z',shell,'#2d2041',3)
    d += path('M39 74 68 91 99 70M69 91v8','none','#5a4a6c',2)
    if kind == 'gunner':
        d += path('M34 51 14 22 40 27 60 13 96 14 124 24 102 52 99 66 76 77 45 64Z',shell,'#2d2041',3)
        d += path('M18 27 35 33 39 46M117 28 103 32 99 43','none','#914972',2)
        d += path('M44 42Q63 32 86 34L100 43 93 58 72 65 46 59Z','#523555','#302041',2)
        d += path('M50 46l16 2-7 8-8-3ZM75 48l14-5 2 7-11 5Z',light)
        d += path('M64 26l8-6 9 5-8 7Z','#f7dba6','#8f5476',1.5)
    else:
        d += path('M37 53 40 28 54 17 70 19 88 9 105 35 102 58 88 72 54 71Z',shell,'#2d2041',3)
        d += path('M50 42Q66 31 96 37L98 51 83 64 61 63 47 55Z','#304955','#283345',2)
        d += path('M54 45l15 4-8 7ZM79 48l12-6-1 9-9 4Z',light)
        d += path('M87 15 79 31 98 33M47 32l12-9','none','#eaffc6',2)
    return d

def cannon():
    return (ellipse(81,24,24,19,'url(#pinkGlow)') +
            path('M8 15 24 9H53L69 15 84 15V32H66L52 35H30L17 41 6 32Z','url(#metal)','#29203e',3) +
            path('M20 15h19l9 7-8 10H18l-6-7Z','url(#gold)','#50384f',2) +
            path('M50 12l4 21m8-17h14m-13 9h11','none','#f1b6d2',2) +
            path('M77 15v17h8V15Z','#f39dc8','#632e60',2) +
            circle(31,23,4,'#ffdfc8'))

def sword():
    return (ellipse(58,20,49,18,'url(#tealGlow)') +
            path('M27 10 77 12 103 20 76 28 26 30Z','#70facc','#4b9b9b',2) +
            path('M30 15 80 16 99 20 78 24 30 25Z','#efffbd') +
            path('M4 15h22v10H4Z','url(#metal)','#2a233e',2) +
            path('M23 8l9 7v10l-9 7Z','url(#gold)','#593a58',2))

def ship(repaired=False):
    accent = '#a9fced' if repaired else '#f2a37d'
    d = ellipse(145,118,137,47,'url(#shadow)')
    d += path('M96 69 56 33 44 37 56 80 16 124 28 136 100 115 182 115 251 136 266 124 227 78 240 37 226 33 185 65Z','url(#metal)','#211d35',4)
    d += path('M58 78 26 122 90 105 106 75ZM223 78l32 44-65-17-18-30Z','url(#gold)','#48334c',3)
    d += path('M48 107l30-10m-36 16 31-9m132-7 30 10m-25-3 31 9','none','#783f59',3)
    d += path('M88 120Q83 82 105 53 125 20 141 13 159 22 179 53 201 81 195 120L169 139 109 139Z','url(#ivory)','#282239',4)
    d += path('M92 111 111 116 172 116 192 108 191 124 167 141 111 141 90 126Z','url(#gold)','#4d364e',2)
    d += path('M110 65 124 45 140 34 156 45 171 65 157 84 126 84Z','url(#glass)','#493b5c',3)
    d += path('M116 65l24-24 22 18-14-6-12 2Z','#7d9fa6') + path('M124 71l17-10 17 10-17 8Z','#6c81a1')
    d += path('M120 94h41l11 11-8 10h-46l-8-10Z','#322842','#6d5268',2)
    d += path('M125 105h33M102 78l-5 18m82-18 7 18M64 55l12 19m144-19-12 19','none',accent,3)
    for x in (78,141,205):
        d += rect(x-12,127,24,17,4,'url(#metal)','stroke="#322640" stroke-width="2"') + path(f'M{x-6} 139h12','none',accent,3)
    if not repaired:
        d += path('M204 90l-18 13 10 2-11 18m-111-34 12 3-7 8 10 6M141 85l-5 10 9 3-5 8','none','#412740',3)
        d += path('M201 90l-10 10m-110-7 5 1','none','#ffaa83',1.5)
        d += ellipse(196,104,24,22,'url(#amberGlow)')
    return d

def crystal():
    d = ellipse(27,36,26,17,'url(#tealGlow)')
    d += path('M27 5 41 17 39 37 27 47 15 37 13 17Z','#173853','#a9fff2',2)
    d += path('M27 9 36 21 32 37 27 42 22 37 18 21Z','url(#cyan)')
    d += path('M27 9 27 32 18 21ZM27 32l9-11-4 16-5 5Z','#55b9cc')
    d += path('M27 11v18m-3-7 3 7 4-7','none','#efffff',1.5)
    return d

def battery():
    return (ellipse(26,27,24,25,'url(#tealGlow)') +
            path('M26 7 40 14 44 28 37 41 26 47 13 41 7 28 12 14Z','#183745','#a9edb6',2) +
            path('M14 15l12-5 12 5M10 28l5 11 11 5 11-6 4-10','none','#62b5ab',1.5) +
            path('M22 17h8v7h7v8h-7v7h-8v-7h-7v-8h7Z','url(#mint)'))

def rock(x,y,r,kind):
    shadow = ellipse(0,7,61,33,'url(#shadow)')
    slab = path('M-50 8-48-13-20-29 13-25 39-17 53 2 39 21-2 29-38 22Z','url(#basalt)','#32253e',2.7)
    slab += path('M-47-12-19-24 13-19 36-13 47 1 22 4 8 18-22 10Z','#69526f')
    slab += path('M-48 8-22 10 8 18 39 10 51 2 39 21-3 28-38 21Z','#44334e')
    slab += path('M-44-11-20-24 12-19 25-15M-22 10-18 19 4 24M17-16l-7 12 15 7-9 11M-38-6l9 2','none','#a88194',1.8,'opacity=".64"')
    if kind == 0:
        slab += path('M-35-9-25-42-12-48 1-27 0-6-16 8Z','url(#basalt)','#4e3c5a',2)
        slab += path('M-24-42-12-47-8-25-16 7-17-19Z','#97768e')
        slab += path('M7 1 14-35 26-48 37-19 29 1 16 12Z','url(#basalt)','#342941',2)
        slab += path('M14-34 26-48 23-20 16 10Z','#775d7e')
        slab += path('M-15-42l4 17-5 17m42-31-4 17','none','#ca9eab',1.6)
    if kind == 1:
        for a,b,s in [(-23,-15,.74),(11,-22,1),(26,-2,.53),(-2,-1,.54)]:
            shard = (path('M-14 19-15-19-1-37 12-17 14 17 0 25Z','#487286','#2f3450',2.2) +
                     path('M-1-36 12-17 14 17 0 25 3-12Z','#65b6ba') +
                     path('M-1-36 3-12-15-19Z','#b5f1dc') +
                     path('M3-12 0 23-7 16-10-16Z','#77c4c1') +
                     path('M-1-28l4 15L0 9','none','#d6fae8',1.45))
            slab += group(shard,f'translate({a} {b}) scale({s})')
        slab += ellipse(2,-14,61,42,'url(#tealGlow)','opacity=".48"')
    if kind == 2:
        for a,b,s in [(-25,-8,.8),(23,-22,1),(2,3,1.25)]:
            plant = (path('M-9 21q13-16 7-39m0 31q1-17 16-23','none','#aa829a',3)+
                     path('M-28-16q4-14 20-15 16-3 24 9-5 13-24 14-15 0-20-8Z','url(#flora)','#583b5c',2)+
                     path('M-23-17q11-9 32-6m-24 8 16-5','none','#f5c3a2',1.4) +
                     path('M7-6q4-11 17-12 5 3 3 8-7 6-20 4Z','#cc91a3','#6e4a68',1))
            slab += group(plant,f'translate({a} {b}) scale({s})')
    return group(shadow+slab,f'translate({x} {y}) scale({r/43:.3f})')

def crater(x,y,s,rot):
    d = ellipse(3,8,76,35,'url(#shadow)')
    d += path('M-61 7Q-66-6-51-20-33-32-3-29 41-32 61-14 75 5 55 19 29 37-16 32-44 27-61 7Z',
              '#48364f','#5f4661',3)
    d += path('M-49 4Q-58-2-38-15-19-26 17-22 54-19 55-4 55 14 23 20-17 30-43 14Z','#31283f')
    d += path('M-54-9Q-28-30 19-24 45-22 55-11M-40 20q35 20 79 0M-53 5l10 6','#3c2c45','#a07587',2,'opacity=".6"')
    d += path('M18-20l-7 9 17 5m-47 4-9 7 8 3','none','#66485f',1.4)
    return group(d,f'translate({x} {y}) rotate({rot}) scale({s})')

def field(landing=(158,520)):
    terrain = rect(0,0,1280,720,0,'#111226') + rect(25,94,1230,570,25,'url(#ground)')
    veins = [
        ('M11 106Q127 89 172 112T332 100Q394 83 493 115T684 130Q763 115 815 92L11 55Z','#242139'),
        ('M-4 118Q106 105 169 123T329 112Q401 96 495 126T693 141Q787 125 844 90','none'),
        ('M26 577q40-40 89-27t75 57q33 48 155 49l-342 54Z','#38283f'),
        ('M25 593q37-37 84-23t75 49q35 33 106 40','none'),
        ('M1106 97q45 74 75 97 38 28 59 94t19 144l64-239-38-121Z','#322742'),
        ('M1127 94q44 72 70 91 46 33 64 102t14 133','none'),
        ('M835 663q45-42 118-41t147-18q53-28 125-5l96 83Z','#3b2b43'),
        ('M859 668q37-31 98-31t147-19q57-30 119-8','none')
    ]
    body = ''
    for d,f in veins:
        body += path(d,f,'#9d626f' if f=='none' else '#6f5067',2.3, 'opacity=".63"')
    # Basalt drift bands and engraved mineral seams.
    for x,y,w,h,col in [(635,376,440,155,'#6b4a64'),(328,198,230,68,'#665069'),(1034,500,277,164,'#79495e'),(230,475,232,155,'#59465a')]:
        body += ellipse(x,y,w,h,col,'opacity=".19"')
        for i in range(8):
            ox,oy = x-w+16+i*8, y-i*9
            body += path(f'M{ox} {oy}q{w*.67} {-h*.63} {w*1.19} {-h*.24}t{w*.69} {h*.63}',
                         'none','#ca9ca6',1,'opacity=".095"')
    for i in range(2550):
        x,y=R.randrange(23,1257),R.randrange(94,669)
        color=R.choice(['#ceacbb','#d08d8c','#1c1e34','#e7beaa','#392c47','#907b9e'])
        if i%9==0:
            body += path(f'M{x} {y}l{R.randrange(3,10)} {-R.randrange(1,4)}','none',color,R.choice([.55,.8,1.2]),'opacity=".20"')
        else:
            body += circle(x,y,R.choice([.45,.6,.75,1.05,1.3]),color,f'opacity="{R.choice([.10,.16,.23,.30])}"')
    # Footprint of the crash site and a discolored debris trail.
    lx,ly = landing
    for i in range(12):
        x,y=lx+R.randrange(-102,32),ly+R.randrange(28,85)
        body += path(f'M{x} {y}l6 -4 9 3-3 4Z',R.choice(['#342639','#795569','#9b6571']),extra='opacity=".7"')
    body += ellipse(lx,ly+2,106,75,'url(#amberGlow)','opacity=".53"')
    for w,h in [(72,52),(83,62),(92,69)]:
        body += ellipse(lx,ly,w,h,'none','stroke="#eab489" stroke-width="1.4" stroke-dasharray="11 7 2 7" opacity=".42"')
    for x,y,s,t in [(88,135,.7,-8),(249,385,.66,12),(127,626,.94,-17),(488,154,.48,-23),(781,254,.47,11),(1148,222,.67,20),(959,405,.48,-9),(1129,627,.7,4),(704,493,.56,-20),(321,465,.37,26)]:
        body += crater(x,y,s,t)
    for x,y,r,k in [(55,271,14,2),(51,420,11,1),(72,579,15,0),(205,642,16,1),(316,117,13,2),(463,111,16,0),(648,114,14,1),(827,109,21,2),(982,110,14,1),(1227,208,19,2),(1220,422,16,1),(1211,496,17,2),(1158,601,13,1),(933,647,17,2),(806,644,14,0),(578,641,15,2)]:
        body += rock(x,y,r,k)
    terrain += group(body,attrs='clip-path="url(#fieldClip)"')
    terrain += rect(25,94,1230,570,25,'none','stroke="#695069" stroke-width="1.5"')
    return terrain

def horizon():
    d = rect(0,0,1280,720,0,'url(#sky)')
    d += ellipse(1020,299,530,359,'url(#pinkGlow)')
    d += ellipse(1084,369,367,258,'url(#amberGlow)')
    for i in range(253):
        x,y=R.randrange(1280),R.randrange(525)
        c=R.choice(['#cfb8df','#9ed7dc','#f3d4b3'])
        if i%18==0:
            d += star(x,y,R.choice([2,3,4,6]),c,.55)
        else:
            d += circle(x,y,R.choice([.45,.6,.8,1,1.35]),c,f'opacity="{R.uniform(.15,.65):.3f}"')
    d += circle(1129,115,67,'url(#pinkGlow)') + circle(1129,115,31,'url(#moon)','stroke="#f0b5ad" stroke-width="1"')
    d += ellipse(1129,117,51,12,'none','transform="rotate(-22 1129 117)" stroke="#e9adbb" stroke-width="1.6" opacity=".56"')
    d += circle(974,276,251,'url(#amberGlow)') + circle(974,276,194,'url(#moon)','stroke="#f6bcab" stroke-width="2"')
    planet = ''
    for i in range(25):
        n=102+i*16
        col=R.choice(['#5c3e6c','#ffcfac','#815677','#e49c91','#b17688'])
        planet += path(f'M765 {n}q{R.randrange(120,185)} {R.randrange(-92,-49)} 229 -33t221 -56',
                       'none',col,R.randrange(2,17),f'opacity="{R.uniform(.09,.43):.2f}"')
    for x,y,w,h in [(865,174,25,10),(983,134,36,9),(864,308,61,14),(1072,277,68,15),(1031,358,31,9),(929,233,32,8)]:
        planet += ellipse(x,y,w,h,'#7d597f','opacity=".25"')
        planet += path(f'M{x-w} {y}q{w*.5} {-h*1.7} {w*1.36} {-h*.7}','none','#ffcda9',2,'opacity=".5"')
    d += group(planet,attrs='clip-path="url(#moonClip)"')
    d += path('M684 352Q881 359 1232 170M727 345q277-23 525-184','none','#ffdabd',1.4,'opacity=".46"')
    layers=[
      ('M0 484 81 410 138 422 190 366 233 410 279 389 323 464 373 477 442 440 510 468 592 430 649 433 694 388 721 403 772 358 830 438 877 436 914 386 960 394 1017 366 1067 404 1120 369 1177 389 1234 339 1280 367V720H0Z','#644866','#ad7383'),
      ('M0 470 61 455 115 471 152 450 194 469 244 451 300 464 356 512 449 515 539 498 633 526 710 471 754 490 797 472 821 503 875 465 923 486 959 480 996 434 1023 416 1050 439 1084 428 1156 469 1195 449 1243 466 1280 453V720H0Z','#473654','#916379'),
      ('M0 546 96 513 217 536 340 566 397 558 465 592 556 583 627 543 720 549 782 534 861 557 938 535 1037 518 1135 535 1242 510 1280 528V720H0Z','#352a45','#765270'),
      ('M0 611q187-77 368-5t352-1q111-35 244-39l92 12 123-43 101 35v150H0Z','#42334c','#7f596c')]
    for outline,color,edge in layers:
        d += path(outline,color,edge,2)
    for i in range(500):
        x,y=R.randrange(1280),R.randrange(560,720)
        if i%3==0:
            d += path(f'M{x} {y}l{R.randrange(5,25)} -2','none',R.choice(['#ad7483','#c3939d','#211d36']),1,'opacity=".23"')
        else:
            d += circle(x,y,R.uniform(.4,1.4),'#cc9daf','opacity=".20"')
    for x,y,r,k in [(1208,610,64,1),(1127,665,46,1),(752,668,43,2),(656,689,53,0),(38,679,54,1),(1249,707,54,2),(1111,570,29,2)]:
        d += rock(x,y,r,k)
    d += rect(0,0,926,720,0,'url(#dark)')
    return d

def intro():
    d = rect(0,0,1280,720,0,'#111127')
    d += ellipse(640,335,512,318,'url(#tealGlow)','opacity=".25"')
    for i in range(140):
        x,y=R.randrange(1280),R.randrange(720)
        d += circle(x,y,R.uniform(.4,1.4),'#9eabc8',f'opacity="{R.uniform(.09,.55):.2f}"')
    for rad in (131,157,235):
        d += circle(640,325,rad,'none','stroke="#80dad7" opacity=".13" stroke-width="1" stroke-dasharray="3 8"')
    d += path('M85 185V88h96M1099 88h96v97M85 534v98h96m918 0h96v-98','none','#505773',1.5)
    return d

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    save('intro',1280,720,intro())
    save('menu',1280,720,horizon())
    terrain_seed = R.getstate()
    save('field',1280,720,field())
    R.setstate(terrain_seed)
    canyon = json.loads((ROOT/'src/world-emerald-canyon.json').read_text())
    save(canyon['backdrop'],1280,720,field(landing=canyon['ship']))
    for kind in range(3):
        save('rock'+str(kind),132,136,rock(66,80,43,kind))
    save('emblem',100,100,badge(),2)
    save('hero',200,180,robot(hero=True),3)
    for pose in ['idle','collect','hit','victory','off']:
        save('robot_'+pose,200,180,robot(pose))
    for step in range(4):
        save('robot_move'+str(step),200,180,robot('move',step))
    for kind in ['gunner','duelist']:
        for step in range(2):
            save(kind+str(step),140,130,alien(kind,step=step))
    save('cannon',96,48,cannon())
    save('sword',110,40,sword())
    save('ship_damaged',282,160,ship())
    save('ship_ready',282,160,ship(True))
    save('cell',54,54,crystal(),2)
    save('heal',52,52,battery(),2)
    save('bolt',46,24,ellipse(24,12,22,11,'url(#pinkGlow)') +
         path('M1 12 24 7 37 5 43 12 37 19 25 17Z','#e969a5') +
         path('M12 12 34 8 40 12 34 16Z','#fff0c8'))
    save('icon',192,192,rect(0,0,192,192,31,'#13132a')+group(badge(),'translate(18 18) scale(1.56)'))

if __name__ == '__main__':
    main()
