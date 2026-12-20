import { flightTrials } from '../shared/flight-trials.js'

// Two descending hoop runs cross the ocean, ending with room to deploy a canopy.
export function islandFlights(scene) {
  return flightTrials(scene, 'skybound-isles-run-', [
    {
      name: 'Firebird',
      launch: [-204, 202, -278],
      course: [
        [-148, 181, -278],
        [-76, 159, -258],
        [-25, 138, -210],
        [-45, 117, -147],
        [-96, 95, -100],
        [-129, 72, -42],
        [-103, 50, 22],
      ],
    },
    {
      name: 'Tailwind',
      launch: [-299, 129, 338],
      course: [
        [-244, 108, 338],
        [-187, 90, 313],
        [-128, 70, 281],
        [-69, 50, 277],
        [-13, 31, 302],
      ],
    },
  ])
}
