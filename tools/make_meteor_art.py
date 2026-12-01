#!/usr/bin/env python3
"""Draw original crystal and meteor PNGs with the project's vector rasterizer."""
from make_art import circle, ellipse, path, save, star


def ruby():
    body = ellipse(54,75,47,24,'url(#pinkGlow)')
    body += path('M53 7 76 24 85 48 73 73 53 96 33 75 22 49 30 25Z',
                 '#681e43','#291931',5)
    body += path('M53 10 76 26 83 48 53 88 25 48 32 27Z','#b52d57','#f672a5',3)
    body += path('M53 10 65 34 61 67 53 88 38 68 35 42Z','#ec4775')
    body += path('M53 10 65 34 35 42 32 27Z','#ff98b6')
    body += path('M76 26 65 34 61 67 83 48Z','#f55677')
    body += path('M25 48 35 42 38 68 53 88Z','#8a1f4a')
    body += path('M61 67 53 88 83 48Z','#8f2147')
    body += path('M53 13 65 34 61 67M35 42 65 34 76 26M30 50 38 68 53 88',
                 'none','#ffc3d5',2,extra='opacity=".83"')
    body += star(48,37,13,'#fff0ee',.95) + star(75,26,6,'#ffd3e5',.8)
    save('cell_ruby',108,108,body)


def emerald():
    body = ellipse(54,75,47,24,'url(#tealGlow)','opacity=".62"')
    body += path('M54 7 76 18 86 42 74 77 54 98 34 77 22 42 32 18Z',
                 '#174f3a','#24323c',5)
    body += path('M54 10 74 21 82 43 71 75 54 93 37 75 26 43 34 21Z','#23734f','#9af9a8',3)
    body += path('M54 10 67 34 58 68 54 93 37 75 38 41Z','#48bd63')
    body += path('M54 10 67 34 38 41 34 21Z','#96ef86')
    body += path('M74 21 82 43 58 68 67 34Z','#56d178')
    body += path('M26 43 38 41 37 75 54 93Z','#1e7150')
    body += path('M82 43 71 75 54 93 58 68Z','#278155')
    body += path('M54 13 67 34 58 68M34 22 38 41 67 34 74 23M38 43 37 75 54 91',
                 'none','#d8ffd1',2,extra='opacity=".78"')
    body += star(48,37,12,'#efffec',.94)
    save('cell_emerald',108,108,body)


def meteor():
    body = circle(48,48,47,'url(#amberGlow)') + circle(48,48,39,'url(#amberGlow)')
    body += path('M25 18 51 9 73 21 86 43 75 71 52 83 28 76 13 54 15 32Z',
                 '#a4423c','#ff8350',4)
    body += path('M25 18 51 9 64 32 40 39 15 32Z','#774155')
    body += path('M51 9 73 21 86 43 64 32Z','#d1644d')
    body += path('M15 32 40 39 36 58 13 54Z','#5a324a')
    body += path('M40 39 64 32 72 58 57 71 36 58Z','#623346')
    body += path('M86 43 72 58 75 71 52 83 57 71 72 58 64 32Z','#f78d55')
    body += path('M13 54 36 58 57 71 52 83 28 76Z','#953f48')
    body += path('M52 11 63 32 42 40 37 58 27 66M64 32 72 58 57 71 52 82M72 58 83 44',
                 'none','#ffc074',2.4)
    body += path('M37 58 47 53 55 56 60 49M60 71 59 64M64 32 73 29',
                 'none','#ff8651',2)
    body += circle(44,23,4,'#422a3d') + ellipse(51,48,7,5,'#402638')
    save('meteor',96,96,body)


if __name__ == '__main__':
    ruby()
    emerald()
    meteor()
