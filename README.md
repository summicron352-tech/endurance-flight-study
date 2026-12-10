# 永恒号穿越吸积盘 · Endurance Flight Study

**简体中文** · [English](README.en.md)

[![片尾的倾斜黑洞全景，永恒号在画面右上方](docs/media/escape.jpg)](https://summicron352-tech.github.io/endurance-flight-study/)

用 Three.js 与 WebGL 2 重建《星际穿越》中永恒号掠过卡冈图雅、两艘飞船先后脱架的镜头。短片共 18 个镜头、2,000 帧。我们为这段航程加了一个结尾：镜头留在黑洞全景上，看永恒号慢慢远去。

**[观看原创配乐版](https://summicron352-tech.github.io/endurance-flight-study/)** · [进入实时场景](https://summicron352-tech.github.io/endurance-flight-study/scene.html) · [旋转查看三维模型](https://summicron352-tech.github.io/endurance-flight-study/model.html)

[YouTube 制作记录](https://www.youtube.com/watch?v=D8dI7yGpUdI)里可以看到建模、分镜调整，以及最后的电影原片与复刻版对照。

## 下载

| 内容 | 文件 |
| --- | --- |
| 原创配乐版 · 1080p / 83.42 秒 | [MP4](https://summicron352-tech.github.io/endurance-flight-study/media/endurance.mp4) |
| 同画面无声版 · 1080p / 83.42 秒 | [MP4](https://summicron352-tech.github.io/endurance-flight-study/media/endurance-silent.mp4) |
| 永恒号 · 四船对接 | [GLB](https://summicron352-tech.github.io/endurance-flight-study/models/endurance.glb) |
| 徘徊者号 | [GLB](https://summicron352-tech.github.io/endurance-flight-study/models/ranger.glb) |
| 登陆者号 | [GLB](https://summicron352-tech.github.io/endurance-flight-study/models/lander.glb) |

整船模型保留舱段、子船与对接口的层级。可以在 Blender 中单独选取部件。模型尺寸、对接口和分镜设计见[制作笔记](src/使用说明.md)。

## 自己配乐

公开配乐版使用创作者自己的乐曲《永恒号》，并叠入程序生成的脱架机械声与低频环境声。出于音乐版权考虑，电影配乐《Detach》和带有该曲的混音仅保存在本地。原片对照请通过上面的 YouTube 链接观看。

想试自己的配乐，可以把无声 MP4 和自作或已获授权的音乐拖进剪辑软件。登陆者号脱架约在 0:48，徘徊者号脱架约在 0:53，黑洞全景约从 1:05 开始。可以用这三个位置试副歌的落点。用 FFmpeg 也能直接合成：

```sh
ffmpeg -i endurance-silent.mp4 -ss 00:00:00 -i "我的音乐.wav" \
  -map 0:v:0 -map 1:a:0 -c:v copy -af apad -c:a aac -b:a 256k \
  -shortest -movflags +faststart endurance-with-music.mp4
```

把 `-ss` 后的时间换成想用的音乐起点。无声 MP4 包含全部镜头，音效也可以自行重做。

## 运行与构建

克隆仓库后，在根目录执行 `python3 -m http.server 8000 --directory docs`，然后打开 `http://localhost:8000`。下载的影片可离线播放；实时场景与模型需要支持 WebGL 2 的浏览器。

修改 [src](src/) 里的模型、相机或着色器后，使用 Node.js、npm 和 Python 3 重新构建两个独立页面：

```sh
cd src
npm ci
python3 build.py
```

要从源码导出无声影片，使用 Node.js 22 或更新版本、FFmpeg，以及开启远程调试的独立 Chrome 实例。例如，在一个终端运行 `google-chrome --remote-debugging-address=127.0.0.1 --remote-debugging-port=9493 --user-data-dir=/tmp/endurance-render about:blank`（macOS 可将命令名替换为 Chrome 的可执行文件路径）。另开终端，在 `src` 中运行 `node render.mjs ../docs/scene.html output.mp4`。

本项目为非官方影迷镜头研究。Three.js 的许可见[第三方许可](third-party/three-LICENSE.txt)。
