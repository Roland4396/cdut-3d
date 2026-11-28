# 成理建筑图志 · CDUT 3D Architectural Atlas

<p align="center">
  <strong>成都理工大学（成都主校区）1:2500 全程序化三维建筑沙盘</strong><br/>
  <em>Interactive 1:2500 Procedural Three.js Architectural Maquette of Chengdu University of Technology (Main Campus)</em>
</p>

<p align="center">
  <a href="https://cqu-activity.com/cdut">
    <img src="https://img.shields.io/badge/国内直连-cqu--activity.com%2Fcdut-1E5D66?style=for-the-badge" alt="Live Exhibition" />
  </a>
  <a href="https://roland4396.github.io/cdut-3d/">
    <img src="https://img.shields.io/badge/Live_Demo-GitHub_Pages-285541?style=for-the-badge&logo=githubpages&logoColor=white" alt="Live Demo" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-CC_BY--NC--SA_4.0_%E9%9D%9E%E5%95%86%E7%94%A8-B5563B?style=for-the-badge" alt="CC BY-NC-SA 4.0 Non-Commercial License" />
  </a>
  <img src="https://img.shields.io/badge/Three.js-0.186-1B2430?style=for-the-badge&logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/Vue_3-TypeScript-2D6B52?style=for-the-badge&logo=vuedotjs&logoColor=white" alt="Vue 3 + TypeScript" />
</p>

![成都理工大学主校区 · 蓉城暮色全屏全景](docs/verification/02-cdut-twilight-fullscreen-1440.png)

> **在线展厅 / Live Exhibit:** [https://cqu-activity.com/cdut](https://cqu-activity.com/cdut)（国内直连） · [https://roland4396.github.io/cdut-3d/](https://roland4396.github.io/cdut-3d/)（GitHub Pages）  
> 成都市成华区二仙桥东三路 1 号 · `30.68° N, 104.14° E` · 零外部模型下载、零后端依赖、零在线地图密钥、100% 离线程序化几何与着色器构建。

---

## 展厅亮点 / Highlights

- **全测绘轮廓驱动（Single-Source Survey）**：基于成理主校区 OpenStreetMap z17 精确边界、东风渠双岸与四座过渠桥、砚湖与湖心岛、196 座建筑定向轮廓及多边形孔洞关系（如水上图书馆双内院、自然博物馆六大岩体），同一份离线测绘数据同时驱动 **Three.js 3D 沙盘**、**北向可缩放平面蓝图**、**无 WebGL 矢量化轴测图** 与 **34 处中文建筑档案（Field Folio）**。
- **五大分区与 34 座地标建筑精细演绎**：
  - **自然博物与东风渠中轴**：成都自然博物馆（成都理工大学博物馆）六座斜折花岗岩体、冲孔地层光幕、悬挑恐龙玻璃廊桥与镜面水池；东风渠斜坡护岸与白鳍现代人行桥等四座跨渠通道；大礼堂鼓形体量。
  - **砚湖与 1956–1965 苏式历史红砖核心区**：架空白色方柱立于翠绿砚湖之上的水上图书馆（含双露天中庭）、湖心岛六角亭「如许亭」与拱桥石堤；桐荫路沿线第一至第八教学楼、行政楼围合院落与红砖白柱坡屋顶历史建筑群；第九教学楼圆厅与高架连廊；西大门双立柱、双语校铭与校名石。
  - **东区大圆环与科研体育组团**：东区新图书馆弧形立面、竖向遮阳格栅与穹顶天窗；东一教学楼折翼体量；重檐歇山顶「岭南阁」；地质灾害防治与地质环境保护国家重点实验室开放式八柱钢网架挑棚；西区与香樟两大标准田径场、球场标线、看台及松林/香樟/银杏/芙蓉等生活组团。
- **风格工坊 · 八大独立 3D 雕塑世界（按需懒加载分包，非换色而是完整几何重构，支持 `?style=` 直达）**：
  - `maquette` 建筑沙盘（默认，**30 DC**） · [`?style=lego`](https://cqu-activity.com/cdut/?style=lego) **乐高积木（16,268 块真 3D 积木砖 + 5,587 颗圆柱凸点 + 185 块斜面楔块 + 西大门恐龙 + 逐层「重新拼装」动画，仅 12 DC）** · [`?style=shanshui`](https://cqu-activity.com/cdut/?style=shanshui) **《千里江山》立体手卷（3 道连续脊线噪点雕刻青绿山峦 + 紫檀青玉卷轴 + 飞檐重檐亭 + 乌篷小舟）** · [`?style=anime`](https://cqu-activity.com/cdut/?style=anime) **新海诚动漫手绘（250 团块三阶赛璐珞积雨云城堡 + 深靛蓝 3D 描边 + 星芒水光 + 丁达尔光柱）** · [`?style=papercut`](https://cqu-activity.com/cdut/?style=papercut) **纸雕夜灯灯箱（胡桃木黄铜角箱体 + 8 层立体卡纸等高线 + 4 层镂空星月剪纸幕 + 9 只盘旋千纸鹤）** · [`?style=holo`](https://cqu-activity.com/cdut/?style=holo) **赛博全息作战台（深度遮挡 X-Ray 棱柱 + 分色 CAD 线框 + 三层钛金投影圆座 + 柔边激光雷达扫描）** · [`?style=autumn`](https://cqu-activity.com/cdut/?style=autumn) **金秋银杏盘景（双阶雪松铜边座 + 黄金银杏大道 + 600+ 立体落叶毯 + 南飞秋雁 + 小白龙校车）** · [`?style=snow`](https://cqu-activity.com/cdut/?style=snow) **冬日初雪水晶球（车削核桃木金边底座 + 菲涅尔透明玻璃罩 + 50 棵周边雪松 + 物理 3D 屋顶厚积雪帽与雪人）**。
- **七处校园出入口**：西大门、中门（北2门）、东大门、后校门（北3门）、南门各有独立轴测图版；北1门与西南1门作为围界细部收入模型和蓝图。[校门测绘索引与照片来源](docs/gate-survey.md)。
- **双光影心境（日光档案 & 蓉城暮色）**：一键切换博物馆档案日光与暖金暮色夜景——自然博物馆冲孔地层、教学楼与宿舍暖窗、水上图书馆与东区图书馆穹顶同步点亮。
- **平面蓝图 + 联动 3D 轴测视窗**：北向 1:2500 测绘蓝图支持平滑缩放与拖拽，34 个地标标注经几何算法零重叠排布，悬停高亮建筑群组，右下角实时联动 3D 轴测小窗。
- **足迹沙盘（Clay-to-Color Visit Journal）**：素胚白模 → 待前往青瓷 → 已点亮彩模 + 黄铜小旗三态切换，进度自动保存于浏览器 `localStorage`，且全 34 面小旗仅增加 **4 个 Draw Call**、**0 次着色器重编译**。

---

## 视觉画廊 / Visual Gallery

| 档案日光全景 & 建筑手册 (`Fig. 01` 轴测图版) | 成都自然博物馆 · 六大岩体与悬挑恐龙廊桥 |
| :---: | :---: |
| ![档案日光全景](docs/verification/01-cdut-day-overview-1440.png) | ![成都自然博物馆特写](docs/verification/03-cdut-closeup-museum-1440.png) |

| 砚湖 · 架空水上图书馆 · 如许亭 & 红砖教学区 | 1:2500 平面蓝图 · 东区大圆环 & 联动 3D 轴测窗 |
| :---: | :---: |
| ![砚湖与水上图书馆](docs/verification/04-cdut-closeup-yanhu-waterlib-1440.png) | ![平面蓝图与联动轴测窗](docs/verification/05-cdut-plan-eastring-1440.png) |

| 足迹沙盘 · 素胚白模 / 青瓷 / 彩模黄铜旗 | 移动端竖屏适配 (`390 × 844`, 0 溢出) |
| :---: | :---: |
| ![足迹沙盘](docs/verification/06-cdut-sandbox-clay-1440.png) | <img src="docs/verification/07-cdut-mobile-390.png" alt="移动端竖屏" width="260" /> |

---

| 西大门 · 双塔与校名石 | 东大门 · 挑檐门亭与暮色照明 |
| :---: | :---: |
| ![西大门近景](docs/verification/08-cdut-gates-west-middle-1440.png) | ![东大门近景](docs/verification/09-cdut-gates-east-south-1440.png) |

[查看七处校门近景与测绘方位总表](docs/verification/10-cdut-perimeter-register.png)

### 风格工坊 · 八版材质与光影图鉴 / Style Studio Gallery

![成都理工大学 风格工坊 8 版全览](docs/verification/11-cdut-style-gallery.png)

## 实测渲染与几何指标 / Verified Chrome Metrics

以下数据均在生产构建（`VITE_BASE=/cdut-3d/`）下通过真实 Google Chrome（WebGL2，未降低 DPR、未删减几何细节）实测采集，详见 [style-studio-summary.md](docs/verification/style-studio-summary.md) 与 [style-studio-metrics.json](docs/verification/style-studio-metrics.json)：

| 场景状态 / Scene State | Draw Calls | Triangles | 按需分包 (gzip) | 复访重编译 |
| :--- | ---: | ---: | ---: | ---: |
| 建筑沙盘（Maquette）稳态 | **30** | 179,558 | 主场景 **35.74 kB**（冷启 0 额外分包） | **0** |
| 乐高积木（16,268 砖 + 5,587 凸点） | **12** | 446,716 | 11.23 kB | **0** |
| 赛博全息（深度遮挡 X-Ray + CAD 线框） | **30** | 210,032 | 12.55 kB | **0** |
| 动漫手绘（新海诚三阶积雨云 + 描边） | **28** | 398,754 | 9.87 kB | **0** |
| 金秋银杏 / 冬日初雪水晶球 | **55 / 60** | 374k / 615k | 10.23 / 11.23 kB | **0** |
| 纸雕夜灯 / 青绿山水立体手卷 | **65 / 67** | 164k / 236k | 12.34 / 13.38 kB | **0** |
| 组件销毁释放后 (`dispose`) | — | — | **0 / 0 / 0**（0 几何体 / 0 纹理 / 0 程序残留） | — |

- **植被防穿模审计**：确定性排布 **104 棵乔木 + 210 簇灌木**，与建筑轮廓、道路、渠岸、边界及邻近植被 **0 碰撞**。
- **蓝图标注防重叠审计**：运行 `node scripts/check-plan.mjs` 验证全图 **34 个标注框**：**0 标签重叠、0 锚点遮挡、0 边界裁切**。
- **多端与降级体验**：`1440 × 900` 桌面端与 `390 × 844` 移动端均为 **0 水平溢出、0 控制台报错、0 网络请求失败**；WebGL2 不可用时自动无缝降级为程序化矢量轴测图版、平面蓝图与 34 地标手册。

---

## 本地运行与构建 / Run Locally

```bash
npm ci
npm run dev
```

### 生产构建与蓝图校验

```bash
# 校验 34 个平面蓝图标注几何零重叠
node scripts/check-plan.mjs
node scripts/check-gates.mjs

# 严格 TypeScript/Vue 检查并构建生产包
npm run build

# 模拟 GitHub Pages 子路径预览
VITE_BASE=/cdut-3d/ npm run build
VITE_BASE=/cdut-3d/ npm run preview
```

---

## 操作指南 / Controls

- **3D 视图**：鼠标左键拖拽旋转、滚轮或双指缩放；底部 **11 个预设视角** 与右侧 **建筑手册（34 座地标档案）** 均可触发平滑相机飞越。
- **平面蓝图**：右上/右下控件缩放与复位，拖拽平移，点击蓝图地标同步联动建筑手册与右下角 3D 轴测视窗。
- **足迹沙盘**：点击场景内建筑、地标索引或手册按钮，在 **素胚白模 → 待前往青瓷 → 已点亮彩模** 间循环并插上黄铜小旗。
- **光影与沉浸模式**：顶栏开关切换 **日光 / 蓉城暮色**；右上角全屏图标进入无侧栏沉浸展厅，按 `Esc` 退出。

---

## 数据来源与许可 / Data Attribution & License

- **测绘几何底图**：衍生自 OpenStreetMap z17 测绘数据，**© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)**，遵循 [Open Database License (ODbL 1.0)](https://opendatacommons.org/licenses/odbl/1-0/)。详见 [src/data/README.md](src/data/README.md)。
- **建筑演绎说明**：建筑立面细部、色彩与高程比例系基于校园风貌资料的程序化微缩建筑模型演绎（参考比例 1:2500，含微缩沙盘垂向夸张），仓库中不包含任何受版权保护的实拍照片或第三方 3D 网格资产。
- **非商用开源协议**：本项目（源代码、程序化三维几何、着色器、矢量图版与文档）采用 **[CC BY-NC-SA 4.0（署名-非商业性使用-相同方式共享 4.0 国际）](LICENSE)** 协议开源：**禁止任何形式的商业使用**，允许在署名、非商用及相同方式共享前提下学习交流与二次创作（不覆盖 OpenStreetMap 底图数据的 ODbL 1.0 许可）。
