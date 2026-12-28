# Why is the sky blue?: data provenance

Retrieved 27 December 2026. Figures on screen come from `data/sky.ts`.

## The picture

The sky, the sunset and the view from orbit are computed in `scene/shaders.ts` from the air's own numbers. They
aren't painted and aren't photographs.

| Input | Value | Status | Source |
| --- | --- | --- | --- |
| Rayleigh scattering of air at sea level | 1.24062e-6 / λ⁴ per metre, λ in micrometres | Verified | Bruneton |
| Red, green and blue wavelengths | 0.68, 0.55, 0.44 micrometres | Verified | Bruneton |
| Height by which air thins out by e | 8 km | Verified | Bruneton |
| Radius of the Earth, and where the air ends | 6,360 and 6,420 km | Verified | Bruneton |
| Ozone, in a layer around 25 km up | 0.00065, 0.00188, 0.000085 per km swallowed for red, green and blue | Verified | Hillaire's code, `SkyAtmosphereCommon.cpp` |
| Haze near the sea | 0.0009 per km, 1.2 km deep | Set by us, a clear day | `scene/air.ts` |
| Light scattered more than once | One table per planet | Method | S. Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique", 2020 |
| Dust on Mars | Amount, color and direction | Set by eye to Curiosity's photograph | `scene/air.ts` |
| Gas on Mars, and where its air ends | 0.00002, 0.00005, 0.00012 per km, 100 km | Set by us, too thin to see beside the dust | `scene/air.ts` |
| Ground, hills and water | Colors | Set by eye | `scene/air.ts`, `scene/shaders.ts` |
| Mars: radius, height by which air thins out | 3,389.5 km, 11 km | Verified | NASA Mars fact sheet |

Bruneton: https://ebruneton.github.io/precomputed_atmospheric_scattering/atmosphere/demo/demo.cc.html
Hillaire's code: https://github.com/sebh/UnrealEngineSkyAtmosphere/blob/master/Application/SkyAtmosphereCommon.cpp

## Slide 2 (02-no-air): Without air, noon is black

No figures. The same scene with its air set to nothing. The Moon (notes) "has a very thin and tenuous atmosphere
called an exosphere", https://science.nasa.gov/moon/facts/. That its daytime sky is black is general knowledge.

## Slide 3 (03-three-lights): Air scatters blue light 5.7 times as often as red

| Claim | Value | Status | Source |
| --- | --- | --- | --- |
| Blue light is scattered 5.7 times as often as red | (0.68 / 0.44)⁴ = 5.70 | Derived | Rayleigh's fourth power, at Bruneton's wavelengths |
| Shorter waves scatter more | - | Verified | https://spaceplace.nasa.gov/blue-sky/ "Blue is scattered more than other colors because it travels as shorter, smaller waves." |
| Why not violet (notes) | Less of it arrives, and our eyes are less sensitive to it | Verified | https://math.ucr.edu/home/baez/physics/General/BlueSky/blue_sky.html "our eyes are less sensitive to violet" |

Definition: the ratio holds for these two wavelengths. A redder red or a bluer blue gives another number.
The three tints have the same luminance and the sun stands above the picture, in the middle, so the strips' brightness on screen can be compared.

## Slide 4 (04-sunset): At sunset, light crosses 38 times as much air

| Claim | Value | Status | Source |
| --- | --- | --- | --- |
| Air in the way of a sun on the horizon, against one overhead | 37.9, shown as 38 | Derived | F. Kasten and A. T. Young, Applied Optics 28 (1989) 4735-4738, doi:10.1364/AO.28.004735 |
| Air in the way of a sun 60° up | 1.2 | Derived | Same formula |
| Blue is scattered away on a long path | - | Verified | https://spaceplace.nasa.gov/blue-sky/ "Even more of the blue light is scattered, allowing the reds and yellows to pass straight through to your eyes." |

The formula as coded in pvlib: https://pvlib-python.readthedocs.io/en/stable/_modules/pvlib/atmosphere.html
It counts the mass of air, and is for the sun's height as seen, which refraction raises by about half a degree
at the horizon.

## Slide 5 (05-orbit): From orbit, red and blue share one thin band

| Claim | Value | Status | Source |
| --- | --- | --- | --- |
| Height of the camera (notes) | 400 km | Set by the scene | `scene/views.ts` |
| The Space Station flies about there (notes) | 370 to 460 km | Verified | https://www.nasa.gov/reference/international-space-station/ |

## Slide 6 (06-mars): On Mars, the sunset is blue

| Claim | Value | Status | Source |
| --- | --- | --- | --- |
| Pressure on Mars as a share of Earth's | 6.36 / 1014 mb = 0.6% | Derived | NASA fact sheets, https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html and `earthfact.html` |
| Fine dust lets blue light through better | - | Verified | JPL PIA19400: "Dust in the Martian atmosphere has fine particles that permit blue light to penetrate the atmosphere more efficiently than longer-wavelength colors." |
| Curiosity's first sunset in color (notes) | Sol 956, 15 April 2015 | Verified | Same page |

PIA19400: https://www.jpl.nasa.gov/images/pia19400-sunset-in-mars-gale-crater/, NASA/JPL-Caltech/MSSS/Texas A&M Univ.
The photograph itself isn't in the deck.

## Assets

| Asset | Made by | Licence |
| --- | --- | --- |
| `stills/*.webp` | Drawn from the scene by `scripts/stills.mjs` | Our own |
| Mona Sans (GitHub) | npm, `@fontsource-variable/mona-sans` | SIL Open Font License 1.1 |
