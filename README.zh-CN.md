<img src="assets/morphic.svg" width="64" height="64" alt="">

# Morphic

**一套为 React 设计的扁平流体界面组件库。** 界面变化时，Morphic 帮用户看清手里的操作去了哪里。筛选面板从输入框边缘展开，输入框随之形变，文字和光标留在原位。新增一条笔记，列表和计数同步更新，只有变化的数位滚动。[了解设计原则](docs/design-language.md#why-this-library)。

[在线实验室](https://fantasy194.github.io/morphic/) · [组件目录](https://fantasy194.github.io/morphic/#/components) · [切换歌单](https://fantasy194.github.io/morphic/#/showcase) · [English](README.md)

**Morphic v0.12.0** 包含 48 个组件入口、108 个示例。在[组件工作台](https://fantasy194.github.io/morphic/#/showcase/studio)编辑歌单，再切换配色、控件密度和曲率，输入内容会保留。复制预览链接时只分享展示设置，草稿留在浏览器中。

```sh
npm install @fantasy194/morphic@0.12.0
```

```tsx
import { Button, Input, MorphicProvider } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
```

[npm 包](https://www.npmjs.com/package/@fantasy194/morphic)提供类型声明和编译好的样式，支持 React 18.2+ 和 19，应用无需配置 Tailwind。要在项目里修改组件源码，可打开示例的「安装」页签，或阅读 [shadcn 安装指南](docs/registry.md)。

- [滚动工作清单](https://fantasy194.github.io/morphic/#/components/ScrollArea)，观察内容经过固定标题和页脚时的渐进模糊。
- [新增笔记](https://fantasy194.github.io/morphic/#/components/Surface/heading)，查看 `SectionHeader` 和 `RollingNumber` 如何在同一面板里更新计数。
- [向左或向右展开搜索面板](https://fantasy194.github.io/morphic/#/components/MorphingPopover/side)，对比连体描边和 8px 间距。在[紧凑搜索框](https://fantasy194.github.io/morphic/#/components/Input/compact)中，清除图标随按钮和背景圆心同步移动。

构建工作区时，可以把[日期和时间选择](docs/inputs.md#calendar)、可搜索的 `Select` 与[服务端分页表格](docs/data.md#server-owned-pages)组合起来。`SectionHeader`、`SplitPane` 和 `ScrollArea` 负责页头、分栏和滚动，`MorphicChart` 与 `MorphicTimeline` 用于查看趋势和事件。

<a href="https://fantasy194.github.io/morphic/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/playground-dark.png">
    <img src="assets/playground-light.png" alt="可拖动的双圆、全局弹簧设置与组件实验区" width="1200">
  </picture>
</a>

在实验室里拖开双圆，调节内凹圆角和阻尼，点击重播，再试试下方组件。页面右上角可以切换语言和明暗主题。想看三个动效怎样配合，可以打开[歌单示例](https://fantasy194.github.io/morphic/#/showcase)，切换封面时观察播放量和曲目列表。

## 输入与结构化数据

[Morphic Input](https://fantasy194.github.io/morphic/#/components/inputs) 让背景随操作形变，文字、选区和光标保持稳定。可以并排试用清空、搜索筛选、标签聚合、数字步进、校验反馈和提示词吸收。[输入设计指南](docs/inputs.md) · [观看聊天输入框随换行伸展、删行回弹的实录](assets/composer-height.gif)

[项目任务表](https://fantasy194.github.io/morphic/#/components/data) 是 **Morphic Data** 的第一个组合示例。勾选相邻任务可以看到连续选区，拖动列头可排序或分组，双击任务名可在原处编辑。选中状态跟随任务 ID，位置改变后仍对应原记录。[复制完整表格示例](https://fantasy194.github.io/morphic/docs/data.md) · [数据接口](docs/data.md)

[![项目任务表展示连续选区、进度和批量操作](assets/project-tasks.png)](https://fantasy194.github.io/morphic/#/components/data)

站点本身使用组件库的公开接口搭建。可以从[组件目录](https://fantasy194.github.io/morphic/#/components)查看[双圆交互](https://fantasy194.github.io/morphic/#/components/FusionPair/interactive)和[代码面板](https://fantasy194.github.io/morphic/#/components/CodeBlock)的用法。

## 形变表达什么

打开 [Select](https://fantasy194.github.io/morphic/#/components/Select)，试试「慢放」，也可以[观看操作录屏](assets/select.gif)。选项面板从箭头处伸展，移动的高亮跟随焦点，勾号保留在当前值上。选定或取消，列表沿原路收回。

| 关系 | 可操作的例子 |
| --- | --- |
| 吸附 | [滑块](https://fantasy194.github.io/morphic/#/components/Slider/magneticStop)到达上限时先合圆再收缩，[拖放目标](https://fantasy194.github.io/morphic/#/components/GooeyDraggable)确认接收后回弹 |
| 融合 | [相邻筛选条件](https://fantasy194.github.io/morphic/#/components/FilterChips)连成一组，[处理中](https://fantasy194.github.io/morphic/#/components/MetaballLoader)的粒子聚拢、分开 |
| 分离 | [快捷菜单](https://fantasy194.github.io/morphic/#/components/Menu)分出多个操作，[输入框](https://fantasy194.github.io/morphic/#/components/Composer)在有内容时分出发送按钮 |
| 派生 | [通知](https://fantasy194.github.io/morphic/#/components/SourceToast)从铃铛展开，关闭时回到铃铛 |
| 状态转移 | [标签页](https://fantasy194.github.io/morphic/#/components/GooeyTabs)切换面板，[分段选择](https://fantasy194.github.io/morphic/#/components/RadioGroup/segmented)切换选项，[共享元素](https://fantasy194.github.io/morphic/#/components/SharedElement)跨容器移动。三者共用先放大、再移动、最后收拢的转场 |

[对照三种转场](assets/shared-motion.gif)。分段选择和标签页的外框与选中块沿同一条超椭圆曲线收边，停稳后默认留出 4px 的间隙。共享元素跨容器移动时保留图案本身的轮廓。

在[单条消息示例](https://fantasy194.github.io/morphic/#/components/SourceToast/single)里连续点按 **添加提醒**。第一条从铃铛展开，后续提醒沿胶囊传递一阵波动，文字与关闭按钮留在原位。[观看连续四次提醒](assets/source-toast.gif) · [观看九个组件的交互](assets/relationships.gif)

## 调整轮廓与连接

[观看同一组控件的超椭圆指数从 2 调到 5](assets/contours.gif)

在[动效实验室](https://fantasy194.github.io/morphic/)拖动**超椭圆**滑杆，或在右侧输入指数。数值框本身、渲染模式选择器和[聊天输入框](https://fantasy194.github.io/morphic/#/components/Composer)会一起变化。指数 2 对应圆弧，默认值是 3，调到 5 会保留更长的直边。切换弹性材质会保留这个设置。

在 `MotionProvider` 上设置 `superellipse` 可以统一整套界面的轮廓。为某个区域嵌套一层 `MotionProvider`，即可单独调整。需要和液滴相切的端点仍保持圆形。

Geometry、Select 和 Filter Chips 共用连接弧的柔焦，两侧主体保持清晰。`fusionBlur` 的范围是 0 到 10，默认 4。设为 0 仍保留相切的圆弧，同时关闭数位滚动时的动态柔焦。其余文字、图标与交互区域始终清晰。

在容器上设置 `--mp-feedback`，可以调节悬停和按下时的形变强度。取值为 0 到 1.5，默认 1。在实验室拖动**按压力度**，试按右侧复选框。开启减少动效后，焦点和状态仍清晰可辨。

按 Tab 把焦点移到实验室的双圆上，用方向键调整间距，[两个抓手会变成实心圆，跟着液滴一起移动](assets/keyboard-focus.gif)。输入框获得焦点时底色微变，发送按钮分离后，这层底色仍跟着编辑区域。勾选和已选背景保留在当前选项上。可用 `--mp-focus-size`、`--mp-focus-span` 和 `--mp-focus-wash` [调整焦点反馈](docs/motion.md#focus-and-selection)。

## 安装

### 通过 jsDelivr 在浏览器中使用

[打开音频控件示例](https://fantasy194.github.io/morphic/cdn.html)或[复制完整 HTML](https://fantasy194.github.io/morphic/#/docs/cdn)。示例从同一个 GitHub 标签加载[组件模块](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.12.0/cdn/morphic.js)和[样式表](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.12.0/cdn/morphic.css)，保留导入映射即可与页面共用 React 和 React DOM。只需要几何和弹簧时，可以单独引入[核心模块](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.12.0/cdn/core.js)。

### 在 React 项目中通过 Git 安装

也可以直接从 Git 标签安装。请准备 Git、npm 和 Node 22.12+，允许安装时执行源码构建脚本。

```sh
npm install git+https://github.com/fantasy194/morphic.git#v0.12.0
```

在应用入口引入一次样式。下面是一个带数字滚动的受控滑块。

```tsx
'use client';

import { useState } from 'react';
import { MotionProvider, RollingNumber, Slider } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

export default function Level() {
  const [level, setLevel] = useState(85);

  return (
    <MotionProvider stiffness={320} damping={0.76} fusionBlur={4}>
      <Slider
        magneticStop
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

`onValueChange` 适合预览，`onValueCommitted` 用于松开或键盘确认后提交。需要表示保存成功时，请等待业务结果。在 `html` 上设置 `data-mp-palette="teal"` 和 `data-mp-theme="dark"`，页面和浮层就会使用青绿深色主题。[八套配色](docs/getting-started.md#theme)包含 Aqua（水青）和 Cyan（青蓝），均支持浅色和深色。点击实验室右上角的调色板即可预览并复制主题属性。系统开启减少动效后，组件会即时响应。

## 组件

先看要处理的值或操作。例如，一个 [Input](https://fantasy194.github.io/morphic/#/components/Input) 可以同时提供清空、尾部按钮和筛选面板。[分别开关清空与添加](https://fantasy194.github.io/morphic/#/components/Input/endAction)，输入的草稿会保留。

紧凑布局可以试试 [Input](https://fantasy194.github.io/morphic/#/components/Input/compact)、[Switch](https://fantasy194.github.io/morphic/#/components/Switch/compact) 和 [RadioGroup](https://fantasy194.github.io/morphic/#/components/RadioGroup/compact)。Input 使用 `density="compact"`，保留原生数字 `size` 宽度属性；Switch、RadioGroup 和 SegmentedControl 使用 `size="compact"`。

| 要完成的操作 | 组件和可选能力 |
| --- | --- |
| 统一配色与密度 | `MorphicProvider` 支持内置配色和 `palette="shadcn"` 宿主主题 |
| 触发操作 | `Button` 随文案弹性调整尺寸，`magnetic` 开启磁吸，`iconLabel` 用于图标按钮。`CopyButton` 处理剪贴板结果。 |
| 编辑一个值 | `InputGroup` 组合前后缀和操作，`Input` 可组合 `clearable`、`endAction`、`filters`、`status` 和建议列表。`FieldLabel` 可标记自定义字段 |
| 选择日期或时间 | `Calendar` 支持单选、区间、多日期、秒级时间和快捷选择 |
| 编辑消息、标签或数值 | `Composer` 可加 `suggestions`，`LiquidTokens` 编辑标签数组，`MagneticStepper` 调整数值 |
| 选择与调整 | `Switch`、`Checkbox` 可紧凑显示、`RadioGroup` 可加 `segmented`、`Select`、`FilterChips` 可显示已生效条件、`Slider` 可加 `magneticStop` |
| 导航与内容切换 | `Navigation`、`Link`、`GooeyTabs`、`Accordion`、`ContentTransition` |
| 组织工作区 | `SectionHeader`、`SplitPane`、`ScrollArea`、`ScrollEdges`、`ActivityProvider` |
| 打开浮层 | `Menu` 可加 `contextual`、`MorphingPopover`、`Dialog`、`Tooltip`、`SourceToast` |
| 展示状态和请求进度 | `Badge`、`Skeleton`、`RefreshControl`、`ErrorState`、`ToastViewport` |
| 操作结构化数据 | `MorphicTable`、`MorphicSortButton`、`MorphicCell`、`MorphicProgress`、`MorphicPagination`、`MorphicChart`、`MorphicTimeline` |
| 展示内容 | `Surface`、`Icon`、`Avatar`、`CodeBlock` |
| 表达运动关系 | `SharedElement` 与 `SharedLayout`、`Stagger`、`TextTransition`、`RollingNumber`、`GooeyDraggable`、`LiquidTransition`、`MetaballLoader`、`FusionPair` 与可交互的 `FusionField` |

原有导入方式和链接仍可使用。[组件设计指南](docs/design-language.md#component-boundaries) 说明了如何按语义选择组件。

[Base UI](https://base-ui.com/react/overview/quick-start) 处理键盘、焦点、表单和浮层定位。Morphic 的 Liquid Motion System 负责弹簧、共享元素、错峰与滚动数字。双圆用精确相切的内凹圆弧连接，多物体融合可用局部 SVG 滤镜。文字、图标和点击区域始终独立。

只需要数学与帧调度时，可以从 `@fantasy194/morphic/core` 引入几何函数、弹簧控制器和帧循环。详细示例见[动效指南](docs/motion.md)。

## 给开发者和编程助手

参阅[持续改进流程](docs/rsi.md)。运行 `npm run rsi:dot` 可查看结合 GitHub 公开状态的本地检查报告。

- [llms.txt](https://fantasy194.github.io/morphic/llms.txt) 提供可按需读取的指南和组件索引。
- [llms-full.txt](https://fantasy194.github.io/morphic/llms-full.txt) 包含完整示例、任务表与歌单组合和构建生成的 TypeScript 声明。
- [项目架构](docs/architecture.md)、[验证记录](docs/validation.md)和[贡献指南](CONTRIBUTING.md)介绍源码结构、测试和边界。

```sh
git clone https://github.com/fantasy194/morphic.git
cd morphic
npm ci
npm run dev
```

默认地址为 [127.0.0.1:5173](http://127.0.0.1:5173)。使用 `npm test` 运行核心和文档测试，`npm run build` 生成组件库、`cdn/` 下的浏览器文件与静态站点。先安装 Chromium，再运行 `npm run test:browser`。`npm run check:cdn` 用本地构建和在线 React 依赖验证 HTML 示例，标签和网站发布后用 `npm run check:cdn -- --live` 验证公网文件。`npm pack` 可以生成本地安装包。原版 [index.html](index.html) 保留八种交互，可离线直接打开。

## 致谢

Morphic 的设计参考了 [Liquid Glass UI](https://liquidglass.onemorethink.dev/)、[Motion](https://motion.dev/)、[NumberFlow](https://number-flow.barvian.me/) 和 [shadcn/ui](https://ui.shadcn.com/)。组件使用 [Base UI](https://base-ui.com/) 处理交互、[Tailwind CSS](https://tailwindcss.com/) 和 [CVA](https://cva.style/) 表达样式与变体，图标采用 [Lucide](https://lucide.dev/)。网站搭配使用 [Manrope](https://fonts.google.com/specimen/Manrope) 和 [Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC)。

## 许可

采用 [MIT](LICENSE)，允许商用和修改，无需另行授权。分发时保留原版权和许可声明。依赖及网站字体的许可见[第三方声明](THIRD_PARTY_NOTICES.md)。
