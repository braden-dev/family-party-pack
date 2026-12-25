import type { TrackId } from '../../../shared/games/kart'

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
