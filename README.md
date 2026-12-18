# EnglishForest · 英语森林

英语森林（English Forest）iOS App 的介绍网站：首屏是整座山，下面是 App 截图、A1 到 C2 每一级的单元和课题，最后是 TestFlight 内测的二维码。中英文两种语言，链接后面加 `?lang=zh` 或 `?lang=en` 可以直接打开某一种。

## 本地看

直接双击 `public/index.html` 就能打开。也可以起一个本地服务：

```bash
node scripts/serve.mjs
```

然后打开 http://localhost:4175/ 。

## 发布到 GitHub Pages

1. 在 GitHub 上新建仓库（比如 `softminilabs/english-forest`），把这个文件夹推上去。
2. 仓库的 Settings → Pages → Source 选「GitHub Actions」，只用选一次。
3. 之后每次推到 `main`，`.github/workflows/pages.yml` 会把 `public/` 发布成网站，地址是 `https://softminilabs.github.io/<仓库名>/`。

网页里的路径全是相对路径，仓库叫什么名字都能用。

## 改内容

| 要改的 | 在哪 |
| --- | --- |
| 中英文文案 | `public/src/site.js` 的 `TEXT` |
| 各级地带名和海拔 | `public/src/site.js` 的 `ZONES` |
| 单元和课题 | `public/src/courses.js`，从 Chunkwise-3D 的 `Chunkwise3D/Resources/Lessons/*/text/*.json` 导出 |
| 首屏的 3D 岛 | `public/src/island.js`，拷自 Chunkwise-3D 的 `docs/island.js`（product.html 顶上那座）；three.js r128 和 OrbitControls 在 `public/vendor/`（MIT 许可，见同目录 LICENSE），不走外部 CDN；浏览器不支持 WebGL 时首屏显示 `mountain-*.webp` 这张静态图 |
| 截图和山 | `public/assets/img/`，同一张图分 `-zh`、`-en` 两份 |
| 内测地址 | `public/index.html` 里的 `testflight.apple.com` 链接，二维码是 `public/assets/testflight-qr.svg` |

换了内测地址要重新生成二维码。

字体和 App 一样：英文 Charter（苹果设备自带），中文是 App 里的岁时宋体（思源宋体裁剪改名，SIL OFL 许可，见 `public/assets/fonts/`）。为了小，只截了页面上用到的汉字；文案里加了新的汉字要重新截，不然那几个字会退回系统字体：

```bash
python3 -c "t=''.join(open('public/'+p,encoding='utf-8').read() for p in ['index.html','src/site.js','src/courses.js']);open('/tmp/chars.txt','w').write(''.join(sorted({c for c in t if ord(c)>0x2000})))"
for w in Regular Bold; do pyftsubset <Chunkwise-3D>/Chunkwise3D/Resources/Fonts/SundialSong-$w.otf --text-file=/tmp/chars.txt --flavor=woff2 --layout-features='*' --output-file=public/assets/fonts/sundial-song-$(echo $w | tr A-Z a-z).woff2; done
```

`docs/design-demos/` 是定方向时的三个初稿，不会发布。
