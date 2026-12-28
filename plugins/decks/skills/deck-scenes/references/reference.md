# A path-traced picture to match

`scripts/reference.py` renders one slide with Blender's path tracer, Cycles, from Python. Nothing is installed outside its own folder. It downloads about 650 MB and needs Python 3.11 exactly. Ask the user before running it.

```bash
uv venv --python 3.11 .reference          # or: python3.11 -m venv .reference
uv pip install --python .reference/bin/python bpy==5.0.1
.reference/bin/python <this skill>/scripts/reference.py reference.png --samples 64
```

Keep the folder out of git. A 1920 × 1080 picture takes about 5 seconds on an M3 Max, and much longer on a CPU. Use `--samples 32 --percent 50` while you place things.

Copy the script into the project and change the part between the two marked lines. It measures in slide pixels, from the top left of a 1920 × 1080 slide, so positions carry over to the scene and the camera needs no matching. What to set, in this order:

1. The shapes and where they stand. Use the real proportions, because shadows depend on them.
2. The sun's direction, then its strength against the sky's. This decides more of the look than any material.
3. Materials: base colour, roughness, and real surface photographs where grain matters. Poly Haven and ambientCG have free ones (CC0). Write down where each came from.
4. The camera's distance. Closer gives more perspective.

Then copy the numbers into the scene: the sun's direction and colour, the sky's colours, roughness, the camera. The picture shows what these add up to, such as how dark a shadow gets and how much floor colour lands on a wall, and that is what your lights and shaders have to imitate.

Render the state with the most in it. Render a second one, with the light somewhere else, before you call the scene done, because a scene tuned on one picture often holds only there.
