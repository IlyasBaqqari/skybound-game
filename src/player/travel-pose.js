// How the runner takes a portal, as lists of [when, pose] like the idles. Anything a pose
// leaves out stays as it is when standing.
import { rest } from './idles.js'

const pair = (a, b = a) => [a, b]
const track = (keys) => ({
  times: keys.map(([at]) => at),
  poses: keys.map(([, pose]) => ({ ...rest, ...pose })),
})

export const travels = {
  // From 0 to 1 as the portal charges. It lifts its chin as the light starts, looks
  // about as the sparks close in, goes light on its feet, then gathers itself.
  wait: track([
    [0, {}],
    [0.14, { gaze: 0.24, fold: 0.05, arms: pair([0.08, 0.2, 0]), elbows: pair(0.4) }],
    [
      0.32,
      {
        look: 0.42,
        gaze: 0.1,
        coil: 0.07,
        sway: 0.025,
        arms: pair([0.12, 0.3, 0], [0.02, 0.38, 0]),
        elbows: pair(0.55),
      },
    ],
    [
      0.52,
      {
        look: -0.4,
        gaze: 0.02,
        coil: -0.07,
        sway: -0.025,
        arms: pair([0.02, 0.46, 0], [0.12, 0.38, 0]),
        elbows: pair(0.5),
      },
    ],
    // The pull lifts its arms and draws it up on to its toes, looking down.
    [
      0.74,
      {
        gaze: -0.26,
        fold: -0.06,
        stretch: 0.025,
        hips: 0.03,
        soles: pair(-0.3),
        arms: pair([0.1, 0.78, 0]),
        elbows: pair(0.35),
      },
    ],
    [
      1,
      {
        gaze: -0.08,
        fold: 0.16,
        hips: -0.15,
        legs: pair([0.42, 0.05, 0]),
        knees: pair(0.85),
        arms: pair([-0.4, 0.24, 0]),
        elbows: pair(0.5),
      },
    ],
  ]),
  // Seconds from being taken. Arms and legs are drawn into one line.
  out: track([
    [
      0,
      {
        fold: 0.16,
        hips: -0.15,
        legs: pair([0.42, 0.05, 0]),
        knees: pair(0.85),
        arms: pair([-0.4, 0.24, 0]),
      },
    ],
    [
      0.16,
      {
        fold: 0.2,
        hips: -0.18,
        legs: pair([0.5, 0.05, 0]),
        knees: pair(1),
        arms: pair([-0.55, 0.2, 0]),
      },
    ],
    [
      0.3,
      {
        gaze: -0.3,
        legs: pair([0, 0.01, 0]),
        knees: pair(0),
        soles: pair(-0.6),
        arms: pair([2.9, 0.1, 0]),
        elbows: pair(0.05),
      },
    ],
  ]),
  // Seconds from appearing. It drops in long, takes the landing in its knees and rises.
  in: track([
    [
      0,
      {
        gaze: 0.2,
        legs: pair([0, 0.02, 0]),
        knees: pair(0.05),
        arms: pair([2.4, 0.3, 0]),
        elbows: pair(0.1),
      },
    ],
    [0.2, { gaze: 0.2, legs: pair([0.1, 0.06, 0]), knees: pair(0.2), arms: pair([1.5, 0.8, 0]) }],
    [
      0.34,
      {
        gaze: 0.12,
        fold: 0.22,
        hips: -0.2,
        legs: pair([0.55, 0.12, 0]),
        knees: pair(1.1),
        arms: pair([0.35, 0.75, 0]),
        elbows: pair(0.6),
      },
    ],
    [0.62, { gaze: -0.05, fold: -0.04, hips: 0.01, arms: pair([-0.12, 0.26, 0]) }],
    [0.95, {}],
  ]),
}
