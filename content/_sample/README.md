# Fictional pipeline sample

This catalogue models a trolley accelerating uniformly along a straight, level test track.
Forwards is positive. Every accepted item has a positive starting speed, positive acceleration
and positive elapsed time. The speed cap on the multistep question exercises resampling.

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
