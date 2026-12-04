# Fictional pipeline sample

This catalogue models a trolley accelerating uniformly along a straight, level test track.
Forwards is positive. Every accepted item has a positive starting speed, positive acceleration
and positive elapsed time. The speed cap on the multistep question exercises resampling.

Open the fictional lesson via Study → Example paper → Example module → Example lesson. The
sample uses the full lesson component set and includes a second lesson for continuing the topic.
These lessons use their own reference data and are outside the subject catalogue’s lesson totals.

The multistep question calculates speed from the elapsed time and checks it with the
speed–displacement relation. It uses average speed for the follow-through distance and checks
that result by integrating the speed–time relationship. The notation question checks
acceleration from the change in speed against the acceleration inferred from distance.

The three hand-worked golden inputs give these results:

| Starting speed | Acceleration | Time | Final speed | Distance |
| -------------- | ------------ | ---- | ----------- | -------- |
| 2 m/s          | 1 m/s²       | 2 s  | 4 m/s       | 6 m      |
| 3 m/s          | 2 m/s²       | 3 s  | 9 m/s       | 18 m     |
| 2 m/s          | 2 m/s²       | 5 s  | 12 m/s      | 35 m     |

Technical reference is Bird, _Science and Mathematics for Engineering_, uniformly accelerated
motion (CURRICULUM D.3). The examples and numbers were written for this fixture.

## Rectangle and L-shaped plate centroid

The plate lies above and to the right of its origin. The top rectangle, when present, shares
the base’s left edge. The solution divides the two first moments of area by the total area
to get the centroid coordinates. The independent check integrates the area and its moments
around the polygon’s boundary. Subtract 10 mm from the vertical coordinate to give the signed
offset from the reference line.

| Plate (width × height in mm) | Area (mm²) | ∫x dA, ∫y dA (mm³) | Centroid x, y (mm) | Offset (mm) |
| ---------------------------- | ---------: | -----------------: | -----------------: | ----------: |
| 100 × 40                     |       4000 |    200 000, 80 000 |             50, 20 |          10 |
| 120 × 30, with 30 × 90 leg   |       6300 |   256 500, 256 500 |       285/7, 285/7 |       215/7 |
| 100 × 20, with 40 × 30 leg   |       3200 |    124 000, 62 000 |      38.75, 19.375 |       9.375 |
| 40 × 20                      |        800 |       16 000, 8000 |             20, 10 |           0 |

The geometry, prose and fixture numbers are original. For further reading on the two
approaches, see [Engineering Statics §7.5, Centroids using Composite Parts](https://engineeringstatics.org/composite-parts.html)
and [Engineering Statics §7.7, Centroids using Integration](https://engineeringstatics.org/centroids-by-integration.html).

## Three-step practice trolley run

Resolve the final speed, the mean speed and then the distance. For an independent check,
use the speed–displacement relation on the distance from the constant-acceleration
displacement equation. Dividing that distance by time gives the independent mean speed.

| Initial speed | Acceleration | Time | Final speed     | Mean speed          | Distance         |
| ------------- | ------------ | ---- | --------------- | ------------------- | ---------------- |
| 2 m/s         | 1 m/s²       | 3 s  | 2 + 3 = 5 m/s   | (2 + 5)/2 = 3.5 m/s | 3.5 × 3 = 10.5 m |
| 4 m/s         | 1 m/s²       | 5 s  | 4 + 5 = 9 m/s   | (4 + 9)/2 = 6.5 m/s | 6.5 × 5 = 32.5 m |
| 4 m/s         | 2 m/s²       | 6 s  | 4 + 12 = 16 m/s | (4 + 16)/2 = 10 m/s | 10 × 6 = 60 m    |

The choice blueprints are fictional 70-mark examples. Open
`/exam/DE0000/seven-of-eight` or `/exam/DE0000/compulsory-plus-five` to try them.
Append `?mode=mini&question=q1` to the first route for its multipart mini-mock.
