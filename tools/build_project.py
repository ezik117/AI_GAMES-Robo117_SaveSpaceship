#!/usr/bin/env python3
"""Assemble GDevelop sprites, scene instances, and JavaScript events from src/."""
import argparse
from copy import deepcopy
from pathlib import Path
import json
import uuid

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'src'
PROJECT = ROOT / 'UknownPlanet.json'
NS = uuid.UUID('f82debea-c33a-4294-9608-6663f51742d7')
WORLD = json.loads((SRC / 'world.json').read_text())
COMMON = (SRC / 'common.js').read_text()
LEVELS = (SRC / 'levels.js').read_text()
GAMEPLAY_SHEET = 'PlanetGameplay'
GAMEPLAY_DEFAULTS = {
    'StartLevel': 1,
    'RobotMoveSpeed': 520,
    'GunnerPatrolSpeed': 86,
    'DuelistPatrolSpeed': 83,
    'DuelistChaseSpeed': 148,
    'GunnerAimTime': 1.15,
    'DuelistWindupTime': 0.96,
    'DuelistSwingTime': 0.26,
}


def add_gameplay_defaults(data):
    variables = data.setdefault('variables', [])
    existing = {variable['name'] for variable in variables}
    variables.extend(dict(name=name, type='number', value=value)
                     for name, value in GAMEPLAY_DEFAULTS.items() if name not in existing)


def resource(name, file, kind, **options):
    return dict(name=name, file=file, kind=kind, metadata='', userAdded=True, **options)


def image(name):
    return 'assets/images/' + name + '.png'


def sprite(name, animations, width, height):
    def frame(asset):
        return dict(image=image(asset), hasCustomCollisionMask=False,
                    originPoint=dict(name='origine', x=0, y=0),
                    centerPoint=dict(name='centre', x=width/2, y=height/2, automatic=True),
                    points=[], customCollisionMask=[])

    def animation(label, frames, interval):
        return dict(name=label, useMultipleDirections=False,
                    directions=[dict(looping=True, timeBetweenFrames=interval,
                                     sprites=list(map(frame, frames)))])

    return dict(name=name, type='Sprite', assetStoreId='', adaptCollisionMaskAutomatically=True,
                updateIfNotVisible=False, variables=[], effects=[], behaviors=[],
                animations=[animation(label, frames, interval) for label, frames, interval in animations])


def scene_instances(name, positions):
    instances = []
    for index, (obj,x,y,w,h,layer,z,variables,animation) in enumerate(positions):
        instances.append(dict(name=obj, x=x-w/2, y=y-h/2, width=w, height=h,
                              persistentUuid=str(uuid.uuid5(NS,f'{name}:{obj}:{index}')),
                              angle=0, layer=layer, zOrder=z, customSize=True, keepRatio=True,
                              numberProperties=[dict(name='animation',value=animation)] if animation else [],
                              stringProperties=[], initialVariables=[
                                  dict(name=k, type='number', value=v) for k,v in variables.items()
                              ]))
    return instances


def script_event(*sources):
    return dict(type='BuiltinCommonInstructions::JsCode', useStrict=True, parameterObjects='',
                eventsSheetExpanded=False, inlineCode='\n'.join(sources).splitlines())


def update_event(sheet, event):
    for index, current in enumerate(sheet['events']):
        code = current.get('inlineCode',[])
        first = code.split('\n',1)[0] if isinstance(code,str) else next(iter(code),'')
        if current.get('target') == GAMEPLAY_SHEET or first.startswith('// Shared GDevelop event code.'):
            sheet['events'][index] = event
            return
    sheet['events'].insert(0,event)


def world_instances(world):
    def at(o,x,y,w,h,layer='',z=0,variables=None,animation=0):
        return (o,x,y,w,h,layer,z,variables or {},animation)

    return scene_instances(world['scene'],[
        at('Backdrop',640,360,1280,720),
        at('Ship',*world['ship'],191,108.37,'Actors',world['ship'][1]),
        at('Robot',*world['spawn'],78,70.2,'Actors',world['spawn'][1]),
        at('Gunner',*world['gunner'],75.6,70.2,'Actors',world['gunner'][1]),
        at('Duelist',*world['duelist'],75.6,70.2,'Actors',world['duelist'][1]),
        at('Cannon',*world['gunner'],48,24,'Actors',world['gunner'][1]+2),
        at('Sword',*world['duelist'],58,21.09,'Actors',world['duelist'][1]+2),
        *[at('Cell',x,y,44,44,'Actors',y) for x,y in world['cells']],
        *[at('Heal',x,y,44,44,'Actors',y) for x,y in world['heals']],
        *[at('Obstacle',x,y-r*12/43,132*r/43,136*r/43,'Actors',y,
             {'Radius':r,'Kind':kind},kind) for x,y,r,kind in world['obstacles']]
    ])


def make(sync_worlds=False):
    data = json.loads(PROJECT.read_text())
    add_gameplay_defaults(data)
    variables = {variable['name']:variable for variable in data['variables']}
    variables['TotalLevels']['value'] = len(variables['Levels']['children'])
    assets = [
        resource(p.as_posix(),p.as_posix(),'image',smoothed=True)
        for file in sorted((ROOT/'assets/images').glob('*.png'))
        if (p:=file.relative_to(ROOT))
    ] + [
        resource(p.as_posix(),p.as_posix(),'audio',preloadAsSound=True,preloadAsMusic=False)
        for file in sorted((ROOT/'assets').glob('*/*.wav'))
        if (p:=file.relative_to(ROOT))
    ] + [
        resource(p.as_posix(),p.as_posix(),'font')
        for file in sorted((ROOT/'assets/fonts').glob('*.ttf'))
        if (p:=file.relative_to(ROOT))
    ]
    resources = data['resources']['resources']
    existing_resources = {entry['name'] for entry in resources}
    resources.extend(entry for entry in assets if entry['name'] not in existing_resources)

    # GDevelop preloads images referenced by its objects, including dynamically created sprites.
    if not any(obj['name'] == 'MeteorRock' for obj in data['objects']):
        data['objects'].append(sprite('MeteorRock',[('Default',['meteor'],1)],96,96))
        data['objectsFolderStructure'].setdefault('children',[]).append(dict(objectName='MeteorRock'))

    scenes = {scene['name']:scene for scene in data['layouts']}
    for name in ('Splash','Menu'):
        update_event(scenes[name],script_event(COMMON,LEVELS,(SRC/f'{name.lower()}.js').read_text()))

    link = dict(type='BuiltinCommonInstructions::Link',include=dict(includeConfig=0),target=GAMEPLAY_SHEET)
    worlds = [dict(WORLD,scene='Planet',title='Неизвестная планета')]
    worlds.extend(json.loads(path.read_text()) for path in sorted(SRC.glob('world-*.json')))
    for world in worlds:
        name = world['scene']
        scene = scenes.get(name)
        if scene is None:
            scene = deepcopy(scenes['Planet'])
            scene.update(name=name,title=world['title'],mangledName=name,instances=world_instances(world),events=[link])
            if backdrop := world.get('backdrop'):
                obj = next(obj for obj in scene['objects'] if obj['name']=='Backdrop')
                obj['animations'][0]['directions'][0]['sprites'][0]['image'] = image(backdrop)
            data['layouts'].append(scene)
            data['layoutsFolderStructure']['children'].append(dict(itemName=name))
            scenes[name] = scene
        elif sync_worlds:
            scene['instances'] = world_instances(world)
        update_event(scene,link)

    crystal_skins = [(path.stem.removeprefix('cell_').title(),[path.stem],1)
                     for path in sorted((ROOT/'assets/images').glob('cell_*.png'))]
    animations = sprite('Cell',crystal_skins,108,108)['animations']
    for scene in scenes.values():
        if not any(event.get('target') == GAMEPLAY_SHEET for event in scene['events']):
            continue
        for obj in scene['objects']:
            if obj['name'] == 'Cell':
                names = {animation['name'] for animation in obj['animations']}
                obj['animations'].extend(animation for animation in animations if animation['name'] not in names)

    gameplay = script_event(COMMON,LEVELS,(SRC/'meteors.js').read_text(),(SRC/'planet.js').read_text())
    sheet = next((entry for entry in data['externalEvents'] if entry['name'] == GAMEPLAY_SHEET),None)
    if sheet is None:
        data['externalEvents'].append(dict(name=GAMEPLAY_SHEET,associatedLayout='Planet',events=[gameplay]))
        data['externalEventsFolderStructure'].setdefault('children',[]).append(dict(itemName=GAMEPLAY_SHEET))
    else:
        update_event(sheet,gameplay)
    PROJECT.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sync-worlds',action='store_true',help='Replace placed instances with coordinates from src/world*.json.')
    make(parser.parse_args().sync_worlds)
