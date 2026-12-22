import { flightTrials } from '../shared/flight-trials.js'

// Open-air time trial, east from the observatory. The last hoop leaves
// room to open a chute over the harbour. A missed hoop never forces a reset.
export function riftFlights(scene) {
  return flightTrials(scene, 'skybound-rift-run-', [
    {
      name: 'Sunwake',
      launch: [32, 179, 0],
      course: [
        [90, 161, 0],
        [154, 142, 13],
        [218, 122, 29],
        [270, 102, -4],
        [257, 81, -68],
      ],
    },
    {
      name: 'Starlight',
      launch: [54, 194, -248],
      course: [
        [-12, 171, -248],
        [-78, 151, -267],
        [-145, 131, -265],
        [-210, 110, -241],
        [-253, 90, -189],
        [-262, 71, -127],
        [-241, 53, -70],
      ],
    },
  ])
}
