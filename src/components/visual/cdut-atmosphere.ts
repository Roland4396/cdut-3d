import { color } from './cdut-zone-kit'
import type { CampusStyleId } from '../../utils/campus-style'

// Four linear-light day / night colour pairs, then base + twilight delta
// for sky, key, rim, contact shadow, exposure and the fixed practical lights.
const rig = (hex: string[], values: number[]) => ({ colors: hex.map(color), values })
export const atmosphere: Record<CampusStyleId, ReturnType<typeof rig>> = {
  holo: rig(
    ['#4ED8F0', '#4ED8F0', '#081A28', '#081A28', '#62ECFF', '#62ECFF', '#FFB84D', '#FFB84D'],
    [0.55, 0.0, 0.72, 0.0, 0.85, 0.0, 0.04, 0.0, 1.24, 0.0, 0.35, 0.65],
  ),
  anime: rig(
    ['#D8EEFF', '#B874B8', '#8AA0C8', '#663E68', '#FFF8E2', '#FF9C66', '#BEE8FF', '#FF7E78'],
    [1.82, -0.85, 2.38, -0.72, 0.82, 0.42, 0.14, 0.12, 1.18, -0.04, 0, 1],
  ),
  shanshui: rig(
    ['#F8F4E6', '#7B96A8', '#B5C2B4', '#3D545E', '#FFF6DF', '#DFB888', '#D4E5DD', '#86B0BA'],
    [1.85, -0.95, 1.75, -1.05, 0.48, 0.22, 0.09, 0.09, 1.1, 0.0, 0, 0.75],
  ),
  papercut: rig(
    ['#FFF9EE', '#A8A1C1', '#C9B9A1', '#837379', '#FFF4E0', '#FFA95C', '#F0DFC6', '#FFAF54'],
    [1.72, -0.88, 2.05, -1.58, 0.52, 0.3, 0.18, 0.14, 1.12, 0.02, 0, 0.49],
  ),
  autumn: rig(
    ['#F6F1DF', '#9B85B0', '#C2AD88', '#5D4D54', '#FFE4BB', '#F0A66C', '#FFE1A8', '#D48E68'],
    [1.65, -1.08, 2.32, -1.48, 0.65, 0.25, 0.17, 0.14, 1.15, 0.0, 0, 1],
  ),
  snow: rig(
    ['#ECF5FF', '#7B9AC9', '#C4D2E3', '#4A5C75', '#F8FBFF', '#BBD4F5', '#CFE4FF', '#95B8EC'],
    [1.76, -1.08, 2.02, -1.38, 0.72, 0.22, 0.15, 0.14, 1.12, 0.0, 0.28, 0.92],
  ),
  lego: rig(
    ['#FFFFFF', '#92A9D8', '#C8CCD0', '#5E667A', '#FFFDF6', '#F2BC8E', '#E2EEF8', '#8FB0E8'],
    [1.78, -1.14, 2.28, -1.48, 0.68, 0.24, 0.19, 0.15, 1.16, 0.0, 0, 1],
  ),
  maquette: rig(
    ['#F6FBFF', '#95A9D5', '#B9BDB4', '#706B83', '#FFFAEB', '#F0BC96', '#D5E6EF', '#8BAAE3'],
    [1.63, -1.12, 2.12, -1.46, 0.55, 0.24, 0.17, 0.16, 1.13, 0.0, 0, 1],
  ),
}
