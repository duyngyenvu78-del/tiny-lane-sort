// 72 vật phẩm kiểu đồ chơi 3D mềm, dựng từ path rồi pre-render một lần vào offscreen canvas.
// Nắng chung cho cả cảnh: từ trên-trái, phản quang ấm từ dưới-phải.
import type { CategoryId } from '../game/types';
import { assetImage, onAsset } from './spriteLoader';

export const SPRITE_PX = 160;

export const INK = '#492818';
const PAPER = '#ffffff';
const CLAY = '#ff7a2f', SAGE = '#44c767', SUN = '#ffc83d', WOOD = '#c07a3e', HONEY = '#f4a44c';
const CREAM = '#fff0c4', SKY = '#6fd4f7', NAVY = '#4a78d6', PLUM = '#9b7bff', RED = '#ff5b6e';
const LEAF = '#8ede4e', CHOC = '#8c4f2a', TEAL = '#22c3b6', WHITE = '#fffdf8', GREY = '#c4cfe0';

/** [màu, path] = mảng giấy tô kín; [màu, path, độ dày] = nét vẽ */
export type Shape = [string, string] | [string, string, number];

const c = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const e = (x: number, y: number, rx: number, ry: number) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
const r = (x: number, y: number, w: number, h: number, k = 6) =>
  `M${x + k} ${y}h${w - 2 * k}q${k} 0 ${k} ${k}v${h - 2 * k}q0 ${k} ${-k} ${k}h${2 * k - w}q${-k} 0 ${-k} ${-k}v${2 * k - h}q0 ${-k} ${k} ${-k}Z`;

const ART: Record<CategoryId, Shape[][]> = {
  bakery: [
    // bánh mì que ngắn
    [[HONEY, 'M14 68Q8 52 30 38Q56 20 78 22Q94 28 86 44Q70 66 44 76Q22 82 14 68Z'], [CREAM, 'M34 44l12 12 M50 34l13 12 M66 28l11 11', 6]],
    // sừng bò
    [[HONEY, 'M10 70Q14 34 50 30Q86 34 90 70Q78 66 70 58Q66 72 50 74Q34 72 30 58Q22 68 10 70Z'], [CHOC, 'M31 58Q34 42 44 33 M69 58Q66 42 56 33', 4]],
    // cupcake
    [[CLAY, 'M26 56H74L66 86H34Z'], [CREAM, 'M22 58Q18 42 34 40Q34 22 50 22Q66 22 66 40Q82 42 78 58Z'], [RED, c(50, 20, 8)], [INK, 'M40 62l3 20 M60 62l-3 20', 2.5]],
    // bánh mì gối
    [[WOOD, 'M20 34Q20 18 40 20Q50 14 60 20Q80 18 80 34Q82 44 74 46V80Q50 88 26 80V46Q18 44 20 34Z'], [CREAM, 'M30 36Q32 28 44 30Q50 26 56 30Q68 28 70 36Q70 44 65 45V72Q50 77 35 72V45Q30 44 30 36Z']],
    // bánh donut
    [[HONEY, c(50, 52, 34)], [CLAY, 'M20 50Q20 22 50 22Q80 22 80 50Q72 62 66 54Q58 66 50 58Q40 68 34 56Q26 62 20 50Z'], [CREAM, c(50, 48, 11)], [SUN, 'M32 38l6 3 M62 32l4 6 M68 46l7-1 M40 29l6-2', 4]],
    // bánh xoắn pretzel
    [[HONEY, 'M50 82Q18 70 14 48Q14 24 34 24Q48 26 50 40Q52 26 66 24Q86 24 86 48Q82 70 50 82Z'], [CREAM, e(33, 45, 9, 10)], [CREAM, e(67, 45, 9, 10)], [CREAM, 'M42 62h16L50 73Z'], [WHITE, 'M24 36h2 M76 36h2 M50 50h1 M30 64h2 M70 64h2', 4]],
  ],
  drinks: [
    // chai nước ép
    [[SUN, 'M38 34Q28 42 28 52V84Q28 90 36 90H64Q72 90 72 84V52Q72 42 62 34V22H38Z'], [CLAY, r(36, 10, 28, 13, 3)], [CREAM, r(32, 54, 36, 22, 3)], [CLAY, c(50, 65, 7)]],
    // ly trà sữa
    [[CREAM, 'M26 30H74L66 88Q50 92 34 88Z'], [WOOD, 'M30 52H70L66 86Q50 89 34 86Z'], [SAGE, r(22, 24, 56, 9, 3)], [RED, 'M56 24L66 6', 8], [INK, 'M42 76h1 M52 80h1 M60 73h1 M48 70h1', 7]],
    // hộp sữa
    [[WHITE, 'M26 36L40 20H64L76 36V88H26Z'], [SKY, 'M26 52H76V76H26Z'], [NAVY, 'M40 10H64V20H40Z'], [INK, 'M26 36H76 M40 20L50 36', 2.5], [WHITE, c(50, 64, 8)]],
    // lon soda
    [[TEAL, r(28, 18, 44, 72, 10)], [GREY, e(50, 20, 22, 6)], [CREAM, 'M28 46Q50 36 72 50V68Q50 56 28 66Z'], [INK, 'M44 18h12', 4]],
    // ấm nước chanh
    [[SKY, 'M24 26H68L64 86Q46 92 28 86Z'], [WOOD, 'M66 36Q88 36 82 56Q78 68 64 68', 8], [SUN, 'M28 46H65L62 82Q46 87 31 82Z'], [CREAM, c(44, 62, 11)], [SUN, 'M44 52v20 M34 62h20 M37 55l14 14 M51 55L37 69', 2], [SAGE, 'M22 26H70L68 18H26Z']],
    // trái dừa uống
    [[SAGE, 'M16 52Q18 26 50 26Q82 26 84 52Q80 88 50 88Q20 88 16 52Z'], [CREAM, e(50, 36, 24, 10)], [SUN, 'M56 36L74 8', 7], [CLAY, 'M36 34Q20 8 46 18Z'], [INK, 'M30 56q6 18 20 24', 2.5]],
  ],
  stationery: [
    // bút chì
    [[SUN, 'M22 66L66 22L80 36L36 80Z'], [CREAM, 'M22 66L36 80L12 90Z'], [INK, 'M12 90l5-11l6 6Z'], [CLAY, 'M66 22L74 14Q80 10 85 16Q92 22 88 28L80 36Z'], [HONEY, 'M29 73L73 29', 3]],
    // vở gáy lò xo
    [[SAGE, r(22, 14, 58, 74, 6)], [CREAM, r(34, 26, 36, 20, 3)], [INK, 'M40 33h24 M40 39h16', 2.5], [GREY, 'M16 24h12 M16 38h12 M16 52h12 M16 66h12 M16 78h12', 5], [CLAY, 'M62 14v34l6-6l6 6V14Z']],
    // thước kẻ tam giác
    [[SKY, 'M16 84V14L86 84Z'], [CREAM, 'M30 70V46L54 70Z'], [INK, 'M16 26h8 M16 38h5 M16 50h8 M16 62h5 M32 84v-8 M46 84v-5 M60 84v-8', 2.5]],
    // kéo
    [[GREY, 'M40 58L72 10Q80 14 76 24L54 62Z'], [GREY, 'M60 58L28 10Q20 14 24 24L46 62Z'], [CLAY, c(30, 74, 16)], [CLAY, c(70, 74, 16)], [CREAM, c(30, 74, 7)], [CREAM, c(70, 74, 7)], [INK, c(50, 56, 3)]],
    // lọ mực
    [[NAVY, 'M24 48Q24 36 38 36H62Q76 36 76 48V80Q76 88 66 88H34Q24 88 24 80Z'], [GREY, r(36, 24, 28, 13, 3)], [CREAM, r(32, 54, 36, 22, 4)], [NAVY, 'M50 57q9 11 0 15q-9-4 0-15Z'], [WOOD, 'M58 24L80 6', 7]],
    // cuộn băng dính
    [[PLUM, c(46, 50, 34)], [CREAM, c(46, 50, 17)], [WOOD, c(46, 50, 9)], [PLUM, 'M68 76L92 80L88 66L76 60Z'], [WHITE, 'M22 42q4-14 18-18', 4]],
  ],
  plush: [
    // cá voi bông
    [[NAVY, 'M10 52Q14 24 46 26Q74 28 76 52L92 36Q98 52 82 62Q68 84 40 82Q12 80 10 52Z'], [CREAM, 'M14 60Q40 68 66 58Q58 80 40 80Q20 78 14 60Z'], [INK, c(30, 48, 3.5)], [SKY, 'M40 22Q34 8 24 14 M40 22Q48 8 58 14', 5], [PAPER, 'M52 34l6 6 M58 34l-6 6', 2.5]],
    // khủng long nhỏ
    [[LEAF, 'M30 20Q56 12 58 36Q60 50 74 58L92 58Q86 78 66 78L66 90H52V80H42V90H28L30 62Q16 50 18 36Q18 24 30 20Z'], [SUN, 'M54 22l12 2l-8 8Z'], [SUN, 'M60 42l13 0l-8 10Z'], [CREAM, e(40, 64, 10, 14)], [INK, c(32, 34, 3.5)], [INK, 'M20 46q8 4 14 0', 2.5]],
    // bạch tuộc
    [[CLAY, 'M22 46Q22 16 50 16Q78 16 78 46V62Q92 66 86 78Q76 80 72 70Q72 88 60 86Q52 84 56 72H44Q48 84 40 86Q28 88 28 70Q24 80 14 78Q8 66 22 62Z'], [INK, c(39, 42, 4)], [INK, c(61, 42, 4)], [INK, 'M44 54q6 6 12 0', 3], [SUN, c(32, 52, 4)], [SUN, c(68, 52, 4)]],
    // chim cánh cụt
    [[NAVY, 'M50 10Q78 12 78 48Q92 66 80 68L76 62Q76 86 50 88Q24 86 24 62L20 68Q8 66 22 48Q22 12 50 10Z'], [WHITE, 'M50 30Q60 18 68 34Q72 80 50 80Q28 80 32 34Q40 18 50 30Z'], [INK, c(41, 36, 3.5)], [INK, c(59, 36, 3.5)], [SUN, 'M43 44h14L50 54Z'], [RED, 'M30 58Q50 68 70 58', 8], [SUN, e(38, 89, 10, 5)], [SUN, e(62, 89, 10, 5)]],
    // nhím
    [[WOOD, 'M14 70L8 56L20 54L14 38L30 40L30 22L46 30L56 14L64 30L80 24L78 42L92 46L82 56L90 70Z'], [CREAM, 'M20 72Q30 40 60 48Q80 56 92 76Q70 88 40 86Q22 84 20 72Z'], [INK, c(66, 64, 3.5)], [INK, c(90, 76, 5)], [CLAY, c(58, 74, 5)]],
    // voi con
    [[GREY, c(20, 42, 18)], [GREY, c(80, 42, 18)], [GREY, 'M26 44Q26 16 50 16Q74 16 74 44Q74 62 60 66L60 78Q60 92 44 88Q36 82 44 76Q48 80 48 72V66Q26 62 26 44Z'], [CLAY, c(20, 42, 8)], [CLAY, c(80, 42, 8)], [INK, c(40, 40, 3.5)], [INK, c(60, 40, 3.5)]],
  ],
  ceramics: [
    // tách có quai
    [[CLAY, 'M18 34H68V58Q68 82 43 82Q18 82 18 58Z'], [CLAY, 'M68 42Q88 40 84 56Q80 68 66 66', 8], [CHOC, e(43, 34, 25, 7)], [CREAM, 'M20 54q12 8 23 0t23 0', 4], [SAGE, e(44, 86, 34, 6)]],
    // bình gốm
    [[SKY, 'M38 14H62V24Q58 28 60 34Q80 44 80 62Q80 82 62 90H38Q20 82 20 62Q20 44 40 34Q42 28 38 24Z'], [NAVY, 'M22 56H78V66H22Z'], [CREAM, 'M30 61l4-4l4 4l-4 4Z M46 61l4-4l4 4l-4 4Z M62 61l4-4l4 4l-4 4Z'], [WOOD, r(34, 8, 32, 8, 3)]],
    // bát
    [[SAGE, 'M10 42H90Q88 76 62 82L64 90H36L38 82Q12 76 10 42Z'], [CREAM, e(50, 42, 40, 11)], [SUN, e(50, 43, 26, 6)], [CREAM, 'M22 60h6 M36 68h6 M50 71h6 M64 68h6 M72 60h6', 4]],
    // ấm trà
    [[PLUM, 'M24 50Q24 32 50 32Q76 32 76 50Q80 80 62 84H38Q20 80 24 50Z'], [PLUM, 'M26 56Q8 52 10 32L18 34Q20 46 28 46Z'], [PLUM, 'M74 46Q94 44 90 60Q86 72 72 70', 7], [CREAM, e(50, 34, 20, 5)], [SUN, c(50, 24, 7)], [CREAM, c(50, 60, 9)], [CLAY, c(50, 60, 4)]],
    // đĩa hoa
    [[WHITE, c(50, 50, 40)], [NAVY, c(50, 50, 27), 4], [CLAY, c(50, 36, 8)], [CLAY, c(64, 50, 8)], [CLAY, c(50, 64, 8)], [CLAY, c(36, 50, 8)], [SUN, c(50, 50, 9)]],
    // heo đất
    [[CLAY, 'M18 54Q18 30 48 28Q70 26 80 42L90 44V62L80 66Q76 74 70 76V86H58V80H40V86H28V74Q18 68 18 54Z'], [HONEY, 'M56 30L68 18L72 36Z'], [INK, 'M36 34h16', 4], [SUN, c(44, 18, 9)], [INK, 'M86 50h1 M86 57h1', 4]],
  ],
  plants: [
    // xương rồng
    [[SAGE, 'M40 62V22Q40 10 50 10Q60 10 60 22V62Z'], [SAGE, 'M40 46H28Q22 46 22 38V28', 10], [SAGE, 'M60 52H72Q78 52 78 44V36', 10], [CLAY, 'M28 60H72L66 90H34Z'], [HONEY, r(25, 56, 50, 10, 3)], [RED, c(50, 11, 6)], [CREAM, 'M46 24h1 M54 34h1 M46 44h1', 3.5]],
    // cây lá xẻ
    [[LEAF, 'M48 56Q10 60 12 28Q40 18 48 56Z'], [SAGE, 'M52 54Q52 10 84 12Q96 46 52 54Z'], [LEAF, 'M50 56Q28 30 46 8Q68 26 50 56Z'], [INK, 'M48 56L24 34 M52 54L76 24 M50 56L47 22', 2], [SKY, 'M30 56H70L64 90H36Z'], [CREAM, 'M33 70H67', 5]],
    // hoa hướng dương
    [[SUN, 'M50 6l8 12l14-4l-2 15l14 7l-12 9l8 13l-16 1l-2 14l-12-9l-12 9l-2-14l-16-1l8-13l-12-9l14-7l-2-15l14 4Z'], [CHOC, c(50, 40, 14)], [SAGE, 'M50 66V74', 7], [CLAY, 'M32 72H68L62 92H38Z'], [LEAF, 'M50 72Q62 58 74 66Q66 78 50 72Z']],
    // sen đá
    [[SAGE, 'M50 62Q14 62 10 40Q32 36 50 62Q68 36 90 40Q86 62 50 62Z'], [LEAF, 'M50 62Q22 46 30 20Q48 28 50 62Q52 28 70 20Q78 46 50 62Z'], [CREAM, 'M50 62Q36 36 50 12Q64 36 50 62Z'], [WOOD, 'M20 60H80Q78 90 50 90Q22 90 20 60Z'], [HONEY, 'M24 72h52', 4]],
    // bonsai
    [[WOOD, 'M46 72Q56 56 44 46Q36 38 46 30', 10], [SAGE, 'M14 40Q10 24 28 24Q32 12 46 18Q56 22 52 34Q50 46 34 44Q20 48 14 40Z'], [SAGE, 'M54 50Q52 38 66 38Q74 30 82 40Q92 46 84 56Q70 62 54 50Z'], [NAVY, 'M18 70H82L74 86H26Z'], [NAVY, 'M30 86v6 M70 86v6', 6]],
    // nấm trong chậu
    [[CREAM, 'M42 44H58L62 70H38Z'], [RED, 'M16 48Q18 12 50 12Q82 12 84 48Q50 56 16 48Z'], [WHITE, c(34, 32, 6)], [WHITE, c(56, 24, 5)], [WHITE, c(68, 38, 6)], [WOOD, r(22, 66, 56, 24, 8)], [LEAF, 'M26 66q6-14 14 0 M62 66q8-16 14 0', 5]],
  ],
  sea: [
    // vỏ sò
    [[CLAY, 'M50 84L14 48Q14 20 34 24Q40 10 50 18Q60 10 66 24Q86 20 86 48Z'], [CREAM, 'M50 80L22 42 M50 80L36 28 M50 80V22 M50 80L64 28 M50 80L78 42', 4], [HONEY, r(36, 78, 28, 11, 4)]],
    // sao biển
    [[SUN, 'M50 8Q58 30 62 36Q70 38 92 40Q78 54 70 62Q72 72 78 90Q58 80 50 76Q42 80 22 90Q28 72 30 62Q22 54 8 40Q30 38 38 36Q42 30 50 8Z'], [CREAM, 'M50 22v8 M22 44l8 3 M78 44l-8 3', 4]],
    // thuyền buồm
    [[CLAY, 'M10 64H90L74 86H28Z'], [WOOD, 'M50 64V10', 5], [CREAM, 'M54 14Q82 34 84 56H54Z'], [SKY, 'M46 22L18 56H46Z'], [RED, 'M50 10l18 5l-18 6Z'], [WHITE, 'M20 75h60', 4]],
    // phao tròn
    [[WHITE, c(50, 50, 38)], [RED, 'M50 12Q66 12 77 23L65 35Q58 29 50 29Z M88 50Q88 66 77 77L65 65Q71 58 71 50Z M50 88Q34 88 23 77L35 65Q42 71 50 71Z M12 50Q12 34 23 23L35 35Q29 42 29 50Z'], [SKY, c(50, 50, 18)]],
    // mỏ neo
    [[NAVY, c(50, 18, 9)], [NAVY, 'M50 27V82', 10], [NAVY, 'M30 38H70', 9], [NAVY, 'M16 56Q22 86 50 86Q78 86 84 56', 10], [NAVY, 'M8 62L16 46L28 60Z'], [NAVY, 'M92 62L84 46L72 60Z'], [CREAM, c(50, 18, 3.5)]],
    // cua
    [[RED, e(50, 60, 30, 22)], [RED, 'M24 52Q4 46 10 28Q20 22 24 32L17 35L27 40Q34 44 28 54Z'], [RED, 'M76 52Q96 46 90 28Q80 22 76 32L83 35L73 40Q66 44 72 54Z'], [RED, 'M26 72L14 84 M36 80L30 92 M74 72L86 84 M64 80L70 92', 5]],
  ],
  tools: [
    // búa
    [[WOOD, 'M44 34L56 34L58 88Q50 94 42 88Z'], [GREY, 'M20 18H68Q82 20 88 40Q76 32 66 36V40H20Z'], [CLAY, r(42, 66, 17, 18, 3)], [WHITE, 'M28 24h28', 3]],
    // cờ lê
    [[GREY, 'M22 10Q8 22 16 36Q22 46 34 44L66 76Q62 94 80 92L72 82L80 72L92 80Q94 62 76 62L44 34Q48 16 34 10L34 24L24 28Z'], [WHITE, 'M40 40l24 24', 4]],
    // cọ sơn
    [[WOOD, 'M44 10Q50 4 56 10L58 48H42Z'], [GREY, r(28, 46, 44, 16, 3)], [CREAM, 'M28 62H72L70 80H30Z'], [TEAL, 'M30 74H70V88Q64 96 58 86Q52 96 46 86Q38 96 30 86Z'], [INK, c(50, 17, 3.5)], [HONEY, 'M40 64v10 M52 64v10 M62 64v10', 2]],
    // tua vít
    [[CLAY, 'M14 72L32 54Q40 50 46 56Q52 62 46 70L28 88Q20 92 14 86Q10 80 14 72Z'], [GREY, 'M44 58L76 26', 9], [GREY, 'M72 22L84 12L90 18L80 30Z'], [SUN, 'M22 74l12-12 M28 80l12-12', 3.5]],
    // cuộn thước dây
    [[SUN, 'M14 40Q14 16 44 16Q74 16 76 44V74H20Q14 74 14 66Z'], [CREAM, 'M70 62H94V74H70Z'], [CHOC, c(44, 44, 16)], [SUN, c(44, 44, 6)], [INK, 'M76 62v5 M82 62v7 M88 62v5 M94 60v18', 2.5]],
    // bình tưới
    [[TEAL, r(30, 40, 44, 46, 10)], [TEAL, 'M32 52L10 30L18 24L40 46Z'], [TEAL, 'M42 40Q44 14 66 20Q86 28 74 58', 7], [GREY, 'M6 34L18 18L24 24L12 38Z'], [CREAM, 'M30 60H74', 6], [SKY, 'M6 46v6 M14 48v8', 3.5]],
  ],
  lanterns: [
    // đèn lồng tròn
    [[CLAY, e(50, 52, 34, 28)], [SUN, e(50, 52, 14, 27)], [CHOC, r(34, 18, 32, 10, 3)], [CHOC, r(34, 76, 32, 10, 3)], [INK, 'M50 18V6', 3], [RED, 'M50 86v10 M44 86l-3 9 M56 86l3 9', 3.5]],
    // đèn dầu
    [[TEAL, 'M28 70H72L80 90H20Z'], [CREAM, 'M36 70Q22 46 40 26H60Q78 46 64 70Z'], [SUN, 'M50 34Q64 52 50 64Q36 52 50 34Z'], [RED, 'M50 46q7 9 0 14q-7-5 0-14Z'], [GREY, r(36, 16, 28, 11, 3)], [GREY, 'M40 16Q50 0 60 16', 4]],
    // đèn lồng trụ
    [[RED, r(26, 24, 48, 56, 16)], [WOOD, r(30, 14, 40, 12, 3)], [WOOD, r(30, 78, 40, 12, 3)], [SUN, 'M38 28Q30 52 38 76 M50 26v52 M62 28Q70 52 62 76', 3.5], [CREAM, c(50, 52, 9)], [INK, 'M50 14V5', 3]],
    // đèn bàn
    [[SUN, 'M30 16H70L84 52H16Z'], [WOOD, 'M50 52V78', 9], [WOOD, e(50, 84, 26, 9)], [CREAM, 'M24 44h52', 5], [INK, 'M66 52v14', 2.5], [CLAY, c(66, 68, 4)]],
    // nến
    [[CREAM, r(34, 40, 32, 40, 5)], [SUN, 'M50 6Q70 26 50 36Q30 26 50 6Z'], [CLAY, 'M50 18q8 9 0 15q-8-6 0-15Z'], [INK, 'M50 35v7', 3], [WHITE, 'M34 46q8 14 12 2q6 10 10-2', 5], [SAGE, e(48, 82, 34, 10)], [SAGE, 'M80 80Q94 70 80 66', 5]],
    // đèn sao
    [[SUN, 'M50 8L61 34L90 37L68 56L75 86L50 70L25 86L32 56L10 37L39 34Z'], [CREAM, c(50, 50, 13)], [CLAY, 'M50 42v16 M42 50h16', 3], [INK, 'M50 8V3', 3], [RED, 'M50 72v20 M44 90h12', 4]],
  ],
  fruits: [
    // táo
    [[RED, 'M50 32Q74 18 84 42Q90 72 66 88Q56 92 50 86Q44 92 34 88Q10 72 16 42Q26 18 50 32Z'], [WOOD, 'M50 32Q48 18 56 10', 6], [LEAF, 'M54 22Q68 4 82 16Q70 32 54 22Z'], [WHITE, 'M28 46q2-10 12-13', 5]],
    // cam
    [[SUN, c(50, 54, 34)], [SAGE, 'M50 24l-16-6l12 10l-4 10l8-8l10 8l-4-12l12-8Z'], [CLAY, 'M32 56h1 M42 70h1 M62 72h1 M70 56h1 M56 60h1', 4], [WHITE, 'M28 46q4-12 14-15', 5]],
    // chuối
    [[SUN, 'M22 16L32 14Q36 58 86 66Q94 70 88 78Q56 96 28 66Q14 46 22 16Z'], [HONEY, 'M28 34Q34 66 76 76', 3.5], [CHOC, 'M22 16l2-9l8 0v8Z'], [CHOC, c(87, 72, 4)]],
    // dâu
    [[RED, 'M50 90Q16 68 16 42Q18 26 36 28Q50 26 64 28Q82 26 84 42Q84 68 50 90Z'], [SAGE, 'M22 30L36 26L34 12L48 22L56 10L60 24L78 20L66 32Q44 40 22 30Z'], [CREAM, 'M32 46h1 M46 56h1 M62 46h1 M40 70h1 M58 68h1 M68 56h1 M50 80h1', 4.5]],
    // dưa hấu
    [[SAGE, 'M6 34H94Q90 88 50 88Q10 88 6 34Z'], [CREAM, 'M13 34H87Q82 80 50 80Q18 80 13 34Z'], [RED, 'M19 34H81Q76 72 50 72Q24 72 19 34Z'], [INK, 'M34 46v4 M50 52v4 M66 46v4 M42 62v3 M60 62v3', 4.5]],
    // nho
    [[PLUM, c(34, 40, 13)], [PLUM, c(58, 36, 13)], [PLUM, c(72, 50, 12)], [PLUM, c(46, 56, 13)], [PLUM, c(64, 68, 12)], [PLUM, c(36, 70, 11)], [PLUM, c(50, 82, 11)], [WOOD, 'M48 28Q46 14 56 8', 6], [LEAF, 'M46 22Q26 6 16 20Q28 36 46 22Z'], [WHITE, 'M30 36h4 M54 32h4 M42 52h4', 4]],
  ],
  sweets: [
    // kẹo gói
    [[CLAY, c(50, 50, 24)], [SUN, 'M28 44L8 30Q14 50 8 70L28 56Z'], [SUN, 'M72 44L92 30Q86 50 92 70L72 56Z'], [CREAM, 'M38 30Q52 48 40 70 M54 28Q68 48 58 72', 6]],
    // kẹo mút xoáy
    [[WOOD, 'M50 60V94', 7], [CREAM, c(50, 40, 32)], [TEAL, 'M50 40q8-2 8 6q0 12-14 10q-16-4-12-20q6-18 26-14q20 8 14 30q-8 22-32 18', 7], [RED, 'M40 72L28 66v14Z M60 72L72 66v14Z']],
    // thanh sô cô la
    [[CHOC, r(24, 10, 52, 66, 5)], [WOOD, 'M50 14v50 M28 28h44 M28 46h44', 3.5], [CLAY, 'M20 54L34 62L46 52L60 62L80 54V90H20Z'], [CREAM, r(32, 68, 36, 14, 4)]],
    // kẹo que hình gậy
    [[WHITE, 'M34 92V34Q34 10 56 10Q80 10 80 36H66Q66 24 57 24Q48 24 48 36V92Z'], [RED, 'M35 78l12-10 M35 60l12-10 M36 42l12-10 M44 18l8 9 M62 11l-2 13 M78 24l-12 7', 7]],
    // lọ kẹo
    [[SKY, 'M24 34Q24 26 34 26H66Q76 26 76 34V80Q76 90 66 90H34Q24 90 24 80Z'], [WOOD, r(30, 12, 40, 16, 4)], [RED, c(38, 74, 9)], [SUN, c(56, 76, 9)], [LEAF, c(66, 62, 8)], [PLUM, c(46, 60, 8)], [CLAY, c(34, 56, 7)], [WHITE, 'M31 38v20', 4]],
    // bánh quy hạt
    [[HONEY, 'M50 12Q62 14 70 18Q86 28 87 44Q92 62 78 76Q66 90 48 88Q28 90 18 74Q8 58 14 42Q20 22 36 16Z'], [CHOC, c(34, 36, 7)], [CHOC, c(60, 30, 6)], [CHOC, c(68, 56, 8)], [CHOC, c(44, 60, 6)], [CHOC, c(34, 74, 5)], [CHOC, c(56, 76, 5)]],
  ],
  retro: [
    // radio
    [[CLAY, r(10, 34, 80, 54, 10)], [CREAM, c(34, 61, 18)], [INK, 'M22 55h24 M20 61h28 M22 67h24', 3], [CREAM, r(58, 44, 24, 14, 3)], [SUN, c(64, 72, 6)], [SUN, c(79, 72, 6)], [GREY, 'M26 34L70 10', 4], [INK, 'M68 46v10', 2.5]],
    // máy ảnh
    [[CHOC, r(10, 30, 80, 54, 8)], [CREAM, 'M10 44H90V60H10Z'], [GREY, r(30, 18, 30, 14, 3)], [GREY, c(50, 57, 21)], [NAVY, c(50, 57, 13)], [WHITE, c(45, 52, 4)], [RED, c(77, 38, 4)]],
    // đồng hồ quả chuông
    [[SUN, c(26, 24, 13)], [SUN, c(74, 24, 13)], [TEAL, c(50, 54, 34)], [WHITE, c(50, 54, 25)], [INK, 'M50 54V38 M50 54L62 60', 4], [WOOD, 'M28 82l-8 10 M72 82l8 10', 7], [INK, 'M50 20V10 M42 9h16', 3.5]],
    // băng cát-xét
    [[NAVY, r(8, 24, 84, 56, 6)], [CREAM, r(16, 32, 68, 30, 4)], [CLAY, 'M16 40H84', 8], [INK, c(36, 50, 7)], [INK, c(64, 50, 7)], [WHITE, c(36, 50, 2.5)], [WHITE, c(64, 50, 2.5)], [SKY, 'M26 80L32 68H68L74 80Z']],
    // điện thoại quay số
    [[SAGE, 'M22 48H78L90 88H10Z'], [SAGE, 'M12 44Q10 18 30 20L34 30Q50 24 66 30L70 20Q90 18 88 44L70 44L68 36Q50 30 32 36L30 44Z'], [CREAM, c(50, 66, 17)], [INK, 'M50 54h1 M60 59h1 M62 69h1 M55 77h1 M44 77h1 M38 69h1 M40 59h1', 5], [CLAY, c(50, 66, 6)]],
    // con quay gỗ
    [[CLAY, 'M18 44Q50 24 82 44Q70 74 50 92Q30 74 18 44Z'], [SUN, 'M22 50Q50 62 78 50L72 62Q50 72 28 62Z'], [WOOD, e(50, 40, 30, 10)], [WOOD, r(43, 12, 14, 26, 5)], [INK, 'M50 92v4', 4], [CREAM, 'M36 74q14 6 28 0', 4]],
  ],
};

/** tô 2 tông cho mascot: nửa đậm lộ ra ở mép dưới-phải */
export function celFill(ctx: CanvasRenderingContext2D, path: Path2D, color: string, depth = 6) {
  ctx.fillStyle = mix(color, -0.2);
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  ctx.translate(-depth * 0.8, -depth);
  ctx.fillStyle = color;
  ctx.fill(path);
  ctx.restore();
}

/** pha màu hex về trắng ấm (k > 0) hoặc về bóng ấm ngả tím (k < 0) */
function mix(hex: string, k: number): string {
  if (hex[0] !== '#' || hex.length !== 7) return hex;
  const n = parseInt(hex.slice(1), 16);
  const to = k > 0 ? [255, 250, 236] : [78, 30, 44];
  const t = Math.abs(k);
  const v = [n >> 16, (n >> 8) & 255, n & 255].map((c, i) => Math.round(c + (to[i] - c) * t).toString(16).padStart(2, '0'));
  return `#${v.join('')}`;
}

/** bóng mịn (trái cây, kẹo, đồ uống, gốm, phao), mịn lì (bánh, thú bông, sách, cây, vỏ ốc) hay kim loại / gỗ */
export type Material = 'gloss' | 'matte' | 'metal';
const GLOSSY: CategoryId[] = ['fruits', 'sweets', 'drinks', 'ceramics', 'lanterns'];
export const materialOf = (id: string): Material => {
  const cat = id.split('-')[0] as CategoryId;
  if (cat === 'tools' || id === 'sea-4') return 'metal';
  return GLOSSY.includes(cat) || id === 'sea-3' ? 'gloss' : 'matte';
};

type Bounds = { x: number; y: number; w: number; h: number; area: number };
const boundsCache = new Map<string, Bounds>();
/** khung bao của một path kín, dò theo lưới trong hệ 100 đơn vị */
function boundsOf(ctx: CanvasRenderingContext2D, d: string, path: Path2D): Bounds {
  let hit = boundsCache.get(d);
  if (hit) return hit;
  let x0 = 100, y0 = 100, x1 = 0, y1 = 0, n = 0;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let x = 1; x < 100; x += 3) {
    for (let y = 1; y < 100; y += 3) {
      if (!ctx.isPointInPath(path, x, y)) continue;
      n++;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  ctx.restore();
  hit = n ? { x: x0 - 1.5, y: y0 - 1.5, w: x1 - x0 + 3, h: y1 - y0 + 3, area: n * 9 } : { x: 48, y: 48, w: 4, h: 4, area: 0 };
  boundsCache.set(d, hit);
  return hit;
}

/** một mảng kín: chuyển sắc radial 4 điểm dừng, bóng trong và ánh hắt ấm ở mép dưới-phải */
function solid(g: CanvasRenderingContext2D, path: Path2D, color: string, b: Bounds, mat: Material) {
  const size = Math.max(b.w, b.h);
  const small = b.area < 130;
  const fx = b.x + b.w * 0.32;
  const fy = b.y + b.h * 0.26;
  const grd = g.createRadialGradient(fx, fy, 0, fx + b.w * 0.08, fy + b.h * 0.12, size * 0.98);
  grd.addColorStop(0, mix(color, mat === 'matte' ? 0.24 : 0.36));
  grd.addColorStop(0.38, mix(color, 0.06));
  grd.addColorStop(0.72, mix(color, -0.1));
  grd.addColorStop(1, mix(color, mat === 'matte' ? -0.22 : -0.3));
  g.fillStyle = grd;
  g.fill(path);
  if (small) return;
  g.save();
  g.clip(path);
  // ánh hắt từ mặt quầy lên mép dưới-phải
  g.translate(-2.4, -3);
  g.strokeStyle = mat === 'matte' ? 'rgba(255,226,196,0.34)' : 'rgba(255,232,205,0.62)';
  g.lineWidth = 3.4;
  g.stroke(path);
  // mép trên-trái đón nắng
  g.translate(4.4, 5.4);
  g.strokeStyle = 'rgba(255,255,255,0.3)';
  g.lineWidth = 3;
  g.stroke(path);
  g.restore();
}

/** nét dày (quai, cán, dây): dựng như một ống tròn */
function tube(g: CanvasRenderingContext2D, path: Path2D, color: string, width: number) {
  g.strokeStyle = mix(color, -0.08);
  g.lineWidth = width;
  g.stroke(path);
  if (width < 4.5) return;
  g.save();
  g.translate(-width * 0.12, -width * 0.16);
  g.strokeStyle = mix(color, 0.2);
  g.lineWidth = width * 0.56;
  g.stroke(path);
  g.translate(-width * 0.04, -width * 0.06);
  g.strokeStyle = 'rgba(255,255,255,0.4)';
  g.lineWidth = width * 0.18;
  g.stroke(path);
  g.restore();
}

/** vệt phản quang: lưỡi liềm sắc cho đồ bóng, quầng mịn cho đồ lì, vệt chéo mảnh cho kim loại */
function specular(g: CanvasRenderingContext2D, path: Path2D, b: Bounds, mat: Material) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  g.save();
  g.clip(path);
  g.lineCap = 'round';
  if (mat === 'matte') {
    const [x, y, r] = [b.x + b.w * 0.34, b.y + b.h * 0.26, Math.min(b.w, b.h) * 0.34];
    const glow = g.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, 'rgba(255,255,248,0.5)');
    glow.addColorStop(1, 'rgba(255,255,248,0)');
    g.fillStyle = glow;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  } else if (mat === 'gloss') {
    g.strokeStyle = 'rgba(255,255,255,0.88)';
    g.lineWidth = Math.max(2.6, Math.min(b.w, b.h) * 0.085);
    g.beginPath();
    g.ellipse(cx, cy, b.w * 0.34, b.h * 0.34, 0, Math.PI * 1.07, Math.PI * 1.4);
    g.stroke();
    g.beginPath();
    g.ellipse(cx, cy, b.w * 0.34, b.h * 0.34, 0, Math.PI * 1.52, Math.PI * 1.53);
    g.stroke();
  } else {
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(b.x + b.w * 0.14, b.y + b.h * 0.52);
    g.lineTo(b.x + b.w * 0.52, b.y + b.h * 0.14);
    g.stroke();
  }
  g.restore();
}

/** viền cùng tông: nửa lộ ra ngoài khoảng 0,8–1px trên màn hình */
const RIM = 3.2;

export function drawShapes(g: CanvasRenderingContext2D, shapes: Shape[], mat: Material = 'matte') {
  const paths = shapes.map((s) => new Path2D(s[1]));
  g.lineJoin = 'round';
  g.lineCap = 'round';
  shapes.forEach((s, i) => {
    if (s[2] !== undefined && s[2] < 4.5) return;
    g.strokeStyle = mix(s[0] === INK ? '#6a4128' : s[0], -0.34);
    g.lineWidth = RIM + (s[2] ?? 0);
    g.stroke(paths[i]);
  });
  let main: [number, Bounds] | null = null;
  shapes.forEach((s, i) => {
    if (s[2] !== undefined) return tube(g, paths[i], s[0], s[2]);
    const b = boundsOf(g, s[1], paths[i]);
    if (!main || b.area > main[1].area) main = [i, b];
    // mảng trên đổ bóng nhẹ xuống mảng dưới
    if (i > 0 && b.area > 60) {
      g.save();
      g.globalCompositeOperation = 'source-atop';
      g.translate(1.6, 2.6);
      g.fillStyle = 'rgba(70,25,35,0.2)';
      g.fill(paths[i]);
      g.restore();
    }
    solid(g, paths[i], s[0], b, mat);
    // mắt: một đốm sáng để có hồn
    if (s[0] === INK && b.area < 130) {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(b.x + b.w * 0.36, b.y + b.h * 0.34, Math.max(0.9, b.w * 0.15), 0, Math.PI * 2);
      g.fill();
    }
  });
  const best = main as [number, Bounds] | null;
  if (best && best[1].area > 200) specular(g, paths[best[0]], best[1], mat);
}

/** nét trang trí vụn bị bỏ khi vẽ sprite; giữ lại nét làm nên hình dáng (kim đồng hồ, ăng-ten…) */
const KEEP_THIN = new Set(['M50 54V38 M50 54L62 60', 'M26 34L70 10', 'M50 18V6', 'M50 14V5', 'M50 35v7', 'M50 8V3']);
const essential = (s: Shape) => s[2] === undefined || KEEP_THIN.has(s[1]) || (s[2] >= 4.5 && s[0] !== WHITE);

const cache = new Map<string, HTMLCanvasElement>();
const urlCache = new Map<string, string>();
const flats = new Map<string, HTMLCanvasElement>();
const masks = new Map<string, Uint8ClampedArray>();

function blank(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = cv.height = SPRITE_PX;
  return [cv, cv.getContext('2d')!];
}

/** ảnh 3D thật (nếu manifest có) đặt vừa khổ sprite */
function fromImage(img: HTMLImageElement): HTMLCanvasElement {
  const [canvas, g] = blank();
  const k = (SPRITE_PX * 0.94) / Math.max(img.naturalWidth, img.naturalHeight);
  g.drawImage(img, (SPRITE_PX - img.naturalWidth * k) / 2, (SPRITE_PX - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  return canvas;
}

function render(id: string): HTMLCanvasElement {
  const img = assetImage('items', id);
  if (img) return fromImage(img);
  const [cat, variant] = id.split('-') as [CategoryId, string];
  const [canvas, g] = blank();
  const k = (SPRITE_PX / 100) * 0.86;
  g.translate((SPRITE_PX - 100 * k) / 2, (SPRITE_PX - 100 * k) / 2);
  g.scale(k, k);
  drawShapes(g, ART[cat][Number(variant)].filter(essential), materialOf(id));
  // khối chung cho cả món: ửng nắng trên-trái, tối dịu dưới-phải
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  const light = g.createLinearGradient(SPRITE_PX * 0.2, SPRITE_PX * 0.08, SPRITE_PX * 0.82, SPRITE_PX * 0.96);
  light.addColorStop(0, 'rgba(255,248,224,0.12)');
  light.addColorStop(0.48, 'rgba(255,248,224,0)');
  light.addColorStop(1, 'rgba(74,32,58,0.2)');
  g.fillStyle = light;
  g.fillRect(0, 0, SPRITE_PX, SPRITE_PX);
  return balance(canvas);
}

export function sprite(id: string): HTMLCanvasElement {
  let cv = cache.get(id);
  if (!cv) cache.set(id, (cv = render(id)));
  return cv;
}

/** hình bóng một màu của sprite, dùng làm bóng tiếp đất và viền trắng khi nhấc món */
export function flatSprite(id: string, color: string): HTMLCanvasElement {
  const key = `${id}|${color}`;
  let cv = flats.get(key);
  if (cv) return cv;
  const [canvas, ctx] = blank();
  ctx.drawImage(sprite(id), 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, SPRITE_PX, SPRITE_PX);
  cv = canvas;
  flats.set(key, cv);
  return cv;
}

export function spriteUrl(id: string): string {
  let u = urlCache.get(id);
  if (!u) {
    u = sprite(id).toDataURL();
    urlCache.set(id, u);
  }
  return u;
}

const shaded = new Map<string, HTMLCanvasElement>();
/** món đang nằm trong tiệm; `covered` tối nhẹ */
export function roomSprite(id: string, covered = false): HTMLCanvasElement {
  if (!covered) return sprite(id);
  let cv = shaded.get(id);
  if (cv) return cv;
  const [canvas, g] = blank();
  g.drawImage(sprite(id), 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(73,40,40,0.17)';
  g.fillRect(0, 0, SPRITE_PX, SPRITE_PX);
  cv = canvas;
  shaded.set(id, cv);
  return cv;
}

/** khổ chuẩn (cạnh dài của phần có hình) để vỏ sò, mỏ neo, bình, chùm nho trông cân nhau */
const TARGET = SPRITE_PX * 0.82;
function balance(src: HTMLCanvasElement): HTMLCanvasElement {
  const { data } = src.getContext('2d')!.getImageData(0, 0, SPRITE_PX, SPRITE_PX);
  let x0 = SPRITE_PX, y0 = SPRITE_PX, x1 = 0, y1 = 0;
  for (let y = 0; y < SPRITE_PX; y++) {
    for (let x = 0; x < SPRITE_PX; x++) {
      if (data[(y * SPRITE_PX + x) * 4 + 3] < 40) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  if (x1 <= x0 || y1 <= y0) return src;
  // lấy trung bình nhân hai cạnh để món dài mảnh không bị phóng quá tay
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const k = Math.min(1.16, Math.max(0.88, (TARGET * 0.92) / Math.sqrt(w * h)), (SPRITE_PX - 4) / Math.max(w, h));
  const [out, g] = blank();
  g.drawImage(src, x0, y0, w, h, (SPRITE_PX - w * k) / 2, (SPRITE_PX - h * k) / 2, w * k, h * k);
  return out;
}

/** tại điểm (u, v) ∈ 0..1 của sprite có hình hay không, để chạm đúng món đang thấy */
export function opaqueAt(id: string, u: number, v: number): boolean {
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
  let data = masks.get(id);
  if (!data) {
    data = sprite(id).getContext('2d')!.getImageData(0, 0, SPRITE_PX, SPRITE_PX).data;
    masks.set(id, data);
  }
  return data[(Math.floor(v * SPRITE_PX) * SPRITE_PX + Math.floor(u * SPRITE_PX)) * 4 + 3] > 60;
}

// ảnh 3D vừa tải xong thì bỏ mọi bản vẽ cũ của món đó
onAsset((kind, id) => {
  if (kind !== 'items') return;
  for (const map of [cache, urlCache, masks, shaded, stickers]) map.delete(id);
  for (const key of flats.keys()) if (key.startsWith(`${id}|`)) flats.delete(key);
});

const stickers = new Map<string, string>();
/** sticker viền trắng dày cho intro và nền desktop */
export function stickerUrl(id: string): string {
  let u = stickers.get(id);
  if (!u) {
    const pad = 12;
    const [white, w] = blank();
    w.drawImage(sprite(id), 0, 0);
    w.globalCompositeOperation = 'source-in';
    w.fillStyle = '#fff';
    w.fillRect(0, 0, SPRITE_PX, SPRITE_PX);
    const cv = document.createElement('canvas');
    cv.width = cv.height = SPRITE_PX + pad * 2;
    const g = cv.getContext('2d')!;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.drawImage(white, pad + Math.cos(a) * 9, pad + Math.sin(a) * 9);
    }
    g.drawImage(sprite(id), pad, pad);
    u = cv.toDataURL();
    stickers.set(id, u);
  }
  return u;
}

export function prewarmSprites(ids: string[]) {
  for (const id of ids) sprite(id);
}
