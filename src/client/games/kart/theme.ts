import { cups, type TrackId } from '../../../shared/games/kart'
import type { ThemeId } from '../../../shared/themes'

// The race order and IDs stay the same across room themes. Keep the original
// course collections in the standard Grand Prix and the Christmas edition.
export const cupNames: Record<ThemeId, readonly [string, string]> = {
  general: cups,
  christmas: cups,
  newyears: ['Champagne Cup', 'Midnight Cup'],
  halloween: ['Pumpkin Cup', 'Phantom Cup'],
  thanksgiving: ['Maple Cup', 'Harvest Cup'],
  spring: ['Blossom Cup', 'Meadow Cup'],
  summer: ['Sunshine Cup', 'Boardwalk Cup'],
}

type Atmosphere = {
  zenith: string
  horizon: string
  mist: string
  key: string
  rim: string
  night?: boolean
  particles: readonly [string, string]
}

export const atmospheres: Record<ThemeId, Atmosphere | null> = {
  christmas: null, // Use the original sky, lights and snowfall of each course.
  general: {
    zenith: '#2389ef',
    horizon: '#ffdc91',
    mist: '#ffe6be',
    key: '#fff0c9',
    rim: '#bae7ff',
    particles: ['#ffba10', '#fff8b6'],
  },
  newyears: {
    zenith: '#060c38',
    horizon: '#282971',
    mist: '#45528e',
    night: true,
    key: '#ffcf81',
    rim: '#aaccff',
    particles: ['#ffd467', '#eef6ff'],
  },
  halloween: {
    zenith: '#230e44',
    horizon: '#a23e72',
    mist: '#784284',
    night: true,
    key: '#ffad68',
    rim: '#b38aff',
    particles: ['#ff8326', '#adff4a'],
  },
  thanksgiving: {
    zenith: '#bc5260',
    horizon: '#ffcb63',
    mist: '#ffba77',
    key: '#ffcc83',
    rim: '#ff996c',
    particles: ['#de3d19', '#ffb618'],
  },
  spring: {
    zenith: '#65cafa',
    horizon: '#ffdacb',
    mist: '#ffe5e5',
    key: '#fff1dc',
    rim: '#ffb8dd',
    particles: ['#ff80b5', '#fffdf7'],
  },
  summer: {
    zenith: '#1467df',
    horizon: '#ff9a76',
    mist: '#ffc59e',
    key: '#ffe1a4',
    rim: '#57edff',
    particles: ['#ff454d', '#fff18a'],
  },
}

type Theme = {
  zenith: string
  horizon: string
  mist: string
  ground: string
  road: string
  stripe: string
  rail: string
  shade: string
  night?: boolean
}
export const themes: Record<TrackId, Theme> = {
  evergreen: {
    zenith: '#279dee',
    horizon: '#fff5c6',
    mist: '#cdeaff',
    ground: '#daecf7',
    road: '#82b4ce',
    stripe: '#ec3a4a',
    rail: '#136b67',
    shade: '#a4c6e2',
  },
  candycane: {
    zenith: '#32a4fd',
    horizon: '#ffede0',
    mist: '#ffeaef',
    ground: '#fff0e9',
    road: '#9dcde6',
    stripe: '#ee2344',
    rail: '#c61b4c',
    shade: '#d4b5de',
  },
  gingerbread: {
    zenith: '#765ccc',
    horizon: '#ffd395',
    mist: '#ffdaca',
    ground: '#fff0d2',
    road: '#c17c4b',
    stripe: '#ff92b4',
    rail: '#9d4935',
    shade: '#d18479',
  },
  frostbite: {
    zenith: '#332387',
    horizon: '#ffadca',
    mist: '#bcbdff',
    ground: '#a5d4ff',
    road: '#5fcbeb',
    stripe: '#716aea',
    rail: '#315da7',
    shade: '#687cca',
    night: true,
  },
  workshop: {
    zenith: '#bb4b75',
    horizon: '#ffe3a3',
    mist: '#ffd799',
    ground: '#c0824d',
    road: '#b76537',
    stripe: '#f43b33',
    rail: '#13695c',
    shade: '#aa5062',
  },
  reindeer: {
    zenith: '#2d438b',
    horizon: '#ffbc7e',
    mist: '#ecd3dd',
    ground: '#e9e7ff',
    road: '#657691',
    stripe: '#ffc644',
    rail: '#973d2b',
    shade: '#777499',
  },
  chimney: {
    zenith: '#0a124f',
    horizon: '#b177cc',
    mist: '#7c70b2',
    ground: '#b5bdea',
    road: '#674e77',
    stripe: '#fe435c',
    rail: '#bd433e',
    shade: '#323974',
    night: true,
  },
  starlight: {
    zenith: '#08083d',
    horizon: '#392289',
    mist: '#4a328e',
    ground: '#341a66',
    road: '#322881',
    stripe: '#fff0c7',
    rail: '#6bf9ff',
    shade: '#422778',
    night: true,
  },
}
