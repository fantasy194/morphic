<img src="assets/morphic.svg" width="64" height="64" alt="">

# Morphic

**一套为 React 设计的扁平流体界面组件库。** 共享元素让用户看清对象移到了哪里，错峰动画表达阅读顺序，数字滚动显示哪些数位发生了变化。

[在线实验室](https://fantasy194.github.io/morphic/) · [20 个组件示例](https://fantasy194.github.io/morphic/#/components/LiquidSlider) · [切换歌单](https://fantasy194.github.io/morphic/#/showcase) · [English](README.md)

<a href="https://fantasy194.github.io/morphic/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/playground-dark.png">
    <img src="assets/playground-light.png" alt="可拖动的双圆、全局弹簧设置与组件实验区" width="1200">
  </picture>
</a>

在实验室里拖开双圆，调节内凹圆角和阻尼，点击重播，再试试下方组件。页面右上角可以切换语言和明暗主题。想看三个动效怎样配合，可以打开[歌单示例](https://fantasy194.github.io/morphic/#/showcase)，切换封面时观察播放量和曲目列表。

## 安装

首个组件库版本通过 Git 标签分发。请使用安装了 React 和 React DOM 18.2+ 或 19 的 ESM 项目，准备 Git、npm 和 Node 22.12+，允许安装时执行构建脚本。

```sh
npm install git+https://github.com/fantasy194/morphic.git#v0.2.0
```

在应用入口引入一次样式。下面是一个带数字滚动的受控滑块。

```tsx
'use client';

import { useState } from 'react';
import { LiquidSlider, MotionProvider, RollingNumber } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

export default function Level() {
  const [level, setLevel] = useState(85);

  return (
    <MotionProvider stiffness={320} damping={0.76}>
      <LiquidSlider
        label="强度"
        value={level}
        onValueChange={setLevel}
        maxActionLabel="设为最大强度"
        formatValue={value => <RollingNumber value={value} suffix="%" />}
      />
    </MotionProvider>
  );
}
```

`onValueChange` 适合预览，`onValueCommitted` 用于松开或键盘确认后提交。需要表示保存成功时，请等待业务结果。设置 `html` 的 `data-mp-theme="dark"` 可让弹窗继承深色主题。系统开启减少动效后，组件会即时响应。

## 组件

| 类别 | 公开示例 |
| --- | --- |
| 动效 | `SharedElement` 与 `SharedLayout`、`Stagger`、`RollingNumber`、`GooeyDraggable`、`LiquidTransition`、`MetaballLoader` |
| 输入与操作 | `Button`、`MagneticButton`、`Input`、`Switch`、`Checkbox`、`RadioGroup`、`Select`、`LiquidSlider` |
| 导航 | `SegmentedControl`、`GooeyTabs`、`Accordion` |
| 浮层 | `LiquidMenu`、`MorphingPopover`、`Dialog` |

[Base UI](https://base-ui.com/react/overview/quick-start) 处理键盘、焦点、表单和浮层定位。Morphic 的 Liquid Motion System 负责弹簧、共享元素、错峰与滚动数字。双圆用精确相切的内凹圆弧连接，多物体融合可用局部 SVG 滤镜。文字、图标和点击区域始终独立。

只需要数学与帧调度时，可以从 `@fantasy194/morphic/core` 引入几何函数、弹簧控制器和帧循环。详细示例见[动效指南](docs/motion.md)。

## 给开发者和编程助手

- [llms.txt](https://fantasy194.github.io/morphic/llms.txt) 提供可按需读取的指南和组件索引。
- [llms-full.txt](https://fantasy194.github.io/morphic/llms-full.txt) 包含完整示例、歌单组合和构建生成的 TypeScript 声明。
- [项目架构](docs/architecture.md)、[验证记录](docs/validation.md)和[贡献指南](CONTRIBUTING.md)介绍源码结构、测试和边界。

```sh
git clone https://github.com/fantasy194/morphic.git
cd morphic
npm ci
npm run dev
```

默认地址为 [127.0.0.1:5173](http://127.0.0.1:5173)。使用 `npm test` 运行核心和文档测试，`npm run build` 生成组件库与静态站点。先安装 Chromium，再运行 `npm run test:browser`。`npm pack` 可以生成本地安装包。原版 [index.html](index.html) 保留八种交互，可离线直接打开。

## 许可

采用 [MIT](LICENSE)，允许商用和修改，无需另行授权。分发时保留原版权和许可声明。依赖及网站字体的许可见[第三方声明](THIRD_PARTY_NOTICES.md)。
