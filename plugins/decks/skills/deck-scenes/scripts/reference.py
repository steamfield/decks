"""Path-traces one slide with Blender's Cycles: reference.py OUT.png [--samples 64] [--percent 100]

Units are slide pixels: x to the right and y down from the top left of a 1920 x 1080 slide, and depth
away from the viewer. See references/reference.md for how to install `bpy`.
"""

import argparse
import math
import os

import bpy
from mathutils import Vector

WIDTH, HEIGHT = 1920, 1080
METRES = 0.004  # one slide pixel; soft shadows and bumps depend on real sizes

parser = argparse.ArgumentParser()
parser.add_argument("out")
parser.add_argument("--samples", type=int, default=64)
parser.add_argument("--percent", type=int, default=100)
options = parser.parse_args()

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def at(x, y, depth=0):
    """A place on the slide, in Blender's axes: x right, y away from the viewer, z up."""
    return Vector(((x - WIDTH / 2) * METRES, depth * METRES, (HEIGHT / 2 - y) * METRES))


def material(color, roughness=0.6, metallic=0.0):
    made = bpy.data.materials.new("material")
    made.use_nodes = True
    shader = made.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)  # linear, not sRGB
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    return made


def ball(x, y, depth, radius, made):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=radius * METRES, location=at(x, y, depth))
    bpy.ops.object.shade_smooth()
    bpy.context.object.data.materials.append(made)


def box(left, top, right, bottom, near, far, made, bevel=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(at(left, top, near) + at(right, bottom, far)) / 2)
    cube = bpy.context.object
    cube.scale = ((right - left) * METRES, (far - near) * METRES, (bottom - top) * METRES)
    bpy.ops.object.transform_apply(scale=True)
    edges = cube.modifiers.new("edges", "BEVEL")  # real edges are never perfectly sharp
    edges.width, edges.segments = bevel * METRES, 3
    cube.data.materials.append(made)


# ---- The slide: change from here ----------------------------------------------------------------
box(-4000, 880, 6000, 960, -1500, 6000, material((0.55, 0.52, 0.48), 0.7))  # the floor
box(1080, 480, 1240, 880, 100, 260, material((0.5, 0.48, 0.45), 0.8))
ball(760, 740, 0, 140, material((0.7, 0.08, 0.04), 0.35))

SUN_TOWARDS = (0.5, 0.6, 0.7)  # where sunlight goes: right, down, away from the viewer
SUN_STRENGTH, SUN_COLOR, SUN_DEGREES = 6.0, (1.0, 0.82, 0.62), 1.5  # more degrees, softer shadows
SKY_STRENGTH, SKY_COLOR = 0.6, (0.55, 0.7, 1.0)
CAMERA = {"x": 960, "y": 540, "distance": 2400}  # straight ahead of this point; closer is more perspective
# ---- to here ------------------------------------------------------------------------------------

sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.color, sun.angle = SUN_STRENGTH, SUN_COLOR, math.radians(SUN_DEGREES)
light = bpy.data.objects.new("sun", sun)
right, down, away = SUN_TOWARDS
light.rotation_euler = Vector((right, away, -down)).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(light)

scene.world = bpy.data.worlds.new("sky")
scene.world.use_nodes = True
sky = scene.world.node_tree.nodes["Background"]
sky.inputs["Color"].default_value = (*SKY_COLOR, 1)
sky.inputs["Strength"].default_value = SKY_STRENGTH

# The slide's plane (depth 0) fills the frame exactly, wherever the camera stands.
lens = bpy.data.cameras.new("camera")
lens.sensor_width, lens.lens = 36, 36 * CAMERA["distance"] / WIDTH
# Blender counts both shifts in widths of the picture, the vertical one too.
lens.shift_x = (WIDTH / 2 - CAMERA["x"]) / WIDTH
lens.shift_y = (CAMERA["y"] - HEIGHT / 2) / WIDTH
lens.clip_end = 1000
camera = bpy.data.objects.new("camera", lens)
camera.location = at(CAMERA["x"], CAMERA["y"], -CAMERA["distance"])
camera.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(camera)
scene.camera = camera

scene.render.engine = "CYCLES"
scene.cycles.samples = options.samples
scene.cycles.use_denoising = True
devices = bpy.context.preferences.addons["cycles"].preferences
for kind in ("METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"):
    try:
        devices.compute_device_type = kind
    except TypeError:  # not built for this system
        continue
    devices.get_devices()
    if any(device.type == kind for device in devices.devices):
        for device in devices.devices:
            device.use = device.type == kind
        scene.cycles.device = "GPU"
        break

scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
scene.render.resolution_percentage = options.percent
scene.view_settings.view_transform = "AgX"  # "Standard" for exact colours without a tone curve
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = os.path.abspath(options.out)
bpy.ops.render.render(write_still=True)
