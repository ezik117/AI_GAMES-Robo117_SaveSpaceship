#!/usr/bin/env python3
"""Synthesize all soundtrack and sound effects from oscillators and seeded noise."""
from pathlib import Path
import wave

import numpy as np

ROOT = Path(__file__).resolve().parents[1] / 'assets'
RATE = 24000
RNG = np.random.default_rng(117)
TAU = 2 * np.pi


def time(duration):
    return np.arange(round(duration * RATE)) / RATE


def envelope(t, attack=.02, release=.15):
    return np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / release)


def sweep(duration, f0, f1, color=.16, attack=.016, release=.12):
    t = time(duration)
    phase = TAU * (f0 * t + .5 * (f1 - f0) * t*t / duration)
    return (np.sin(phase) + color * np.sin(phase * 2.01) +
            color / 4 * np.sin(phase * 3)) * envelope(t, attack, release)


def noise(duration, soft=28, rng=RNG):
    t = time(duration)
    data = np.convolve(rng.uniform(-1, 1, len(t)), np.ones(soft) / soft, 'same')
    return data * envelope(t, .035, min(.3, duration * .7))


def add(track, sound, offset, gain=1.0):
    start = round(offset * RATE)
    end = min(len(track), start + len(sound))
    track[start:end] += sound[:end-start] * gain


def midi(n):
    return 440 * 2 ** ((n - 69) / 12)


def bell(n, duration, soft=.23):
    t = time(duration)
    phase = TAU * midi(n) * t
    signal = (np.sin(phase) + soft*np.sin(2.002*phase) + .07*np.sin(3.01*phase)) * np.exp(-3*t/duration)
    return signal * envelope(t, .009, min(.20,duration*.4))


def phrase(notes, duration):
    track = np.zeros(len(time(duration)))
    for offset, note, length, amplitude in notes:
        add(track, bell(note,length),offset,amplitude)
    return track


def save(group, name, signal):
    path = ROOT / group / f'{name}.wav'
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path),'wb') as out:
        out.setparams((1,2,RATE,0,'NONE','not compressed'))
        out.writeframes((np.clip(signal,-1,1)*32767).astype('<i2').tobytes())


def soundtrack():
    beat = .61
    duration = 64*beat
    track = np.zeros(len(time(duration)))
    chords = [(43,55,58,62,69),(39,55,58,62,65),(46,53,57,60,65),(48,55,58,62,67),
              (43,55,58,62,67),(39,53,55,58,62),(46,53,57,62,65),(38,53,57,60,64)]
    accents = [
        (0,74),(2.5,77),(4.5,81),(7,79),(10.5,74),(12,70),(13.5,69),(16,72),
        (18,74),(21.5,77),(25,74),(26.5,70),(30,67),(33,74),(35.5,81),
        (39,79),(41.5,77),(43.5,74),(46,70),(49,72),(51,74),(53.5,77),
        (57,76),(59,72),(61.5,69)
    ]
    for idx, chord in enumerate(chords):
        pad_time = time(8*beat + .9)
        for i, note in enumerate(chord):
            phase = TAU * midi(note) * pad_time
            pad = (.8*np.sin(phase) + .22*np.sin(phase*1.004+.3) + .09*np.sin(2.002*phase)) / 1.1
            pad *= envelope(pad_time,.88,1.04)*(.71+.29*np.sin(TAU*.21*pad_time+i))
            offset = idx*8*beat-.45
            start = round(offset * RATE)
            np.add.at(track,(np.arange(len(pad))+start)%len(track),pad*(.09 if i==0 else .039))
        for step in (0,3,5.5):
            add(track,bell(chord[0]+12,1.4), (8*idx+step)*beat,.095)
    for beat_index,note in accents:
        for delay,gain in [(0,.125),(.30,.038),(.61,.017)]:
            start = round((beat_index*beat+delay)*RATE)
            pulse = bell(note,1.10,.13)
            np.add.at(track,(np.arange(len(pulse))+start)%len(track),pulse*gain)
    t=time(duration)
    track += sweep(duration,55,55,attack=.4,release=.4)*.023*(.5+.5*np.cos(TAU*t/duration))
    save('music','low_orbit',track)


def effects():
    tone = phrase([(0,49,.8,.2),(.13,61,.58,.17),(.27,66,.58,.18),(.5,73,1.01,.29),(.64,78,.7,.16)],1.6)
    add(tone,sweep(.75,130,424),0,.13)
    save('sounds','ident',tone)
    save('sounds','ui',sweep(.15,470,650,release=.09)*.38)
    save('sounds','collect',phrase([(0,74,.33,.42),(.07,81,.36,.35),(.14,86,.48,.24)],.65))
    save('sounds','heal',phrase([(0,60,.34,.33),(.11,67,.49,.27),(.21,72,.56,.30),(.30,76,.54,.24)],.86))
    save('sounds','warning',sweep(.45,280,475,.27,release=.26)*.31)
    save('sounds','cannon',sweep(.29,510,95,.25,attack=.008)*.40+noise(.29,12)*.43)
    save('sounds','sword',sweep(.35,235,970,.12,release=.26)*.20+noise(.35,9)*.47)
    save('sounds','hit',sweep(.43,216,71,.42,release=.28)*.39+noise(.43,14)*.39)
    save('sounds','repair',phrase([(0,53,.51,.20),(.14,60,.56,.20),(.31,65,.56,.24),(.54,72,.7,.23),(.77,77,.9,.23)],1.7))
    save('sounds','launch',sweep(2.15,48,145,.35,attack=.21,release=.73)*.29+noise(2.15,29)*.48)
    save('sounds','success',phrase([(0,62,.86,.28),(.15,69,.73,.24),(.3,74,.8,.28),(.47,78,1.22,.27),(.62,81,1.11,.22),(.8,86,1.45,.15)],2.35))
    save('sounds','failure',phrase([(0,59,.8,.23),(.23,55,.85,.31),(.46,50,1.25,.29)],1.75))


def meteor_effects():
    rng = np.random.default_rng(216)
    t = time(.6)
    rush = noise(.6,9,rng) * (.28+1.5*t)
    rush += .23*sweep(.6,150,680,.16,attack=.13,release=.03)
    rush += .11*sweep(.6,92,168,.32,attack=.10,release=.04)
    save('sounds','meteor_approach',rush)

    t = time(.48)
    crackle = noise(.48,4,rng)*np.exp(-7*t)
    impact = .59*sweep(.48,130,38,.44,attack=.006,release=.19)*np.exp(-4*t)
    impact += .63*crackle
    add(impact,sweep(.18,540,95,.29,attack=.004,release=.11),0,.23)
    save('sounds','meteor_impact',impact)


if __name__ == '__main__':
    soundtrack()
    effects()
    meteor_effects()
