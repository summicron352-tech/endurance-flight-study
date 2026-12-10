# Endurance at Gargantua · Endurance Flight Study

[简体中文](README.md) · **English**

[![The final wide shot of Gargantua, with the Endurance visible in the upper right](docs/media/escape.jpg)](https://summicron352-tech.github.io/endurance-flight-study/en.html)

A Three.js and WebGL 2 recreation of the spacecraft separation sequence in *Interstellar*. Across 18 shots and 2,000 frames, the Endurance skims Gargantua’s accretion disk and releases two of its craft. We added a final wide shot that holds on the black hole as the Endurance recedes.

**[Watch with the original score](https://summicron352-tech.github.io/endurance-flight-study/en.html)** · [Download the silent film and models](#downloads) · [Play the real-time scene](https://summicron352-tech.github.io/endurance-flight-study/scene.html)

## Downloads

| Asset | Download |
| --- | --- |
| Silent film · all 2,000 frames, no audio track | [Silent MP4 · 1080p](https://summicron352-tech.github.io/endurance-flight-study/media/endurance-silent.mp4) |
| Endurance with two Rangers and two Landers docked | [Endurance GLB](https://summicron352-tech.github.io/endurance-flight-study/models/endurance.glb) |
| Ranger on its own | [Ranger GLB](https://summicron352-tech.github.io/endurance-flight-study/models/ranger.glb) |
| Lander on its own | [Lander GLB](https://summicron352-tech.github.io/endurance-flight-study/models/lander.glb) |
| Film with the creator’s original score · 83.42 seconds | [Scored MP4 · 1080p](https://summicron352-tech.github.io/endurance-flight-study/media/endurance.mp4) |

[Open the 3D viewer](https://summicron352-tech.github.io/endurance-flight-study/model.html) to rotate the ships. The Rangers dock side by side on opposite sides of the central tube, with a Lander above and another below. The GLB assembly preserves the hierarchy so you can select individual modules, craft and docking ports in Blender. See the [production notes (Chinese)](src/使用说明.md) for dimensions and camera setups.

The [making-of video on YouTube](https://www.youtube.com/watch?v=D8dI7yGpUdI) shows how the ships were built, how the shots were adjusted, and how the finished sequence compares with the film.

## Add your own score

The public scored edition uses the creator’s composition *Endurance* (永恒号), mixed with synthesized release sounds and a low engine rumble. For music rights reasons, “Detach” and the mix that uses it stay in the local reference edit.

Import the silent MP4 and your own or licensed music into your editor. The Lander releases at **0:48**, the Ranger at **0:53**, and the final wide shot begins at **1:05**. Try placing a musical change on one of those cuts. You can also combine the tracks with FFmpeg:

```sh
ffmpeg -i endurance-silent.mp4 -ss 00:00:00 -i "my-music.wav" \
  -map 0:v:0 -map 1:a:0 -c:v copy -af apad -c:a aac -b:a 256k \
  -shortest -movflags +faststart endurance-with-music.mp4
```

Change the time after `-ss` to start partway through your music. The silent film also leaves room to design your own sound effects.

## Run and build

From the repository root, run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000/en.html`. Downloaded films play offline. The real-time scene and model viewer require a browser with WebGL 2 support.

After editing the models, cameras or shaders in [src](src/), rebuild the two interactive pages with Node.js, npm and Python 3:

```sh
cd src
npm ci
python3 build.py
```

To render the silent film from source, install Node.js 22 or later and FFmpeg. Start a separate Chrome instance with a temporary profile:

```sh
google-chrome --remote-debugging-address=127.0.0.1 --remote-debugging-port=9493 --user-data-dir=/tmp/endurance-render about:blank
```

On macOS, replace `google-chrome` with the path to the Chrome executable. In another terminal, run `node render.mjs ../docs/scene.html output.mp4` from `src`.

This is an unofficial fan study. The [Three.js license](third-party/three-LICENSE.txt) is included in the repository.
