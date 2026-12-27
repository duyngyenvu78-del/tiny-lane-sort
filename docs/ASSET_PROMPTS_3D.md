> **Cập nhật lõi Merge-2:** id món giờ là `bake-1…6`, `candy-1…4`, `tea-1…6`, `book-1…4`, `flower-1…6`, `ribbon-1…4`
> và Máy Sinh Đồ `gen-oven`, `gen-flourbin`, `gen-kettle`, `gen-bookcart`, `gen-seedcart`, `gen-kiln` (khai trong `items` của `manifest.json`).
> Các id món và phòng cũ bên dưới không còn được game dùng; mục `rooms` bỏ trống.

# Prompt ảnh 3D cho Khu Phố Tí Hon

Game đang vẽ toàn bộ bằng Canvas 2D. Thả ảnh WebP render vào `public/assets/sprites/`, khai tên trong
`manifest.json`, build lại là game dùng ảnh đó. Món nào chưa khai thì vẫn vẽ bằng Canvas.

```json
{
  "version": 1,
  "items": { "fruits-0": "fruits-0.webp" },
  "rooms": { "bakery_morning": "room-bakery_morning.webp" }
}
```

Tên file chỉ gồm chữ, số, `.`, `-`, `_` (không có thư mục con).

## 1. Khối phong cách (dán trước mọi prompt)

```
cozy matte-glossy 3D clay toy, soft rounded chunky shapes, warm pastel palette,
3/4 isometric view (camera 30 degrees above, turned 45 degrees), orthographic, no perspective distortion,
single key light from the upper left about 40 degrees, warm soft bounce light from the lower right,
smooth subsurface shading, clean silhouette, no ink outline, no sticker border,
transparent background, no ground plane, no cast shadow, no text, no watermark, no logo
```

Negative prompt (nếu công cụ hỗ trợ):

```
flat vector, line art, hard black outline, white halo, photo, realistic grunge, face, eyes, blush,
bedroom, bed, pillow, wooden crate with nails, background scenery, multiple objects
```

Bỏ `face, eyes, blush` khỏi negative khi render thú bông (`plush-*`).

## 2. Khổ ảnh

| Loại | Kích thước | Ghi chú |
| --- | --- | --- |
| Vật phẩm | 256×256 WebP, chất lượng 80–85, mục tiêu ≤ 15 KB | nền trong suốt, món chiếm ~90% khung, canh giữa, không vẽ bóng đổ (game tự vẽ) |
| Quầy tiệm | 1080×1500 WebP (tỷ lệ 360:500), mục tiêu ≤ 120 KB | ảnh đục, gồm cả tường, sàn, thảm và quầy |

Cả 72 món ở 15 KB là khoảng 1,1 MB. Nên nén trước khi đưa vào repo.

## 3. Quầy mẫu: Màn 1, Tiệm Bánh Sớm (`bakery_morning`)

```
[khối phong cách, bỏ "transparent background, no ground plane, no cast shadow"]
empty corner of a tiny street bakery stall seen in 3/4 isometric, two walls meeting at the back corner,
cream subway tile walls, light oak plank floor running diagonally, warm peach-striped rug in the middle,
left wall: light wooden bakery counter with cream top and small striped skirt,
right wall: low glass display case with pastel sweets, window with a small cream-and-peach striped awning,
round low wooden customer table in the middle, small hanging shop sign with a croissant icon,
small potted plant tucked in the back corner, morning sunlight, all tabletops completely empty
```

Ảnh phủ đúng khung thế giới 360×500 (nhân 3 = 1080×1500). Đồ được xếp theo hình học trong
`src/game/roomLayout.ts`, nên mặt quầy phải trùng các đỉnh sau (toạ độ pixel trên ảnh 1080×1500, sai số ±12 px):

| Mặt | Cao độ | Đỉnh (sau → phải → trước → trái) |
| --- | --- | --- |
| Góc tường sát sàn | 0 | (540, 336) |
| Quầy bánh bên trái | 40 | (378, 295) · (540, 373) · (243, 518) · (81, 439) |
| Tủ kính bên phải | 30 | (702, 325) · (999, 469) · (837, 548) · (540, 403) |
| Bàn tròn giữa | 32 | tâm (540, 755), bán trục ngang 279, dọc 136 |

Cách chắc nhất: chụp màn 1 của game làm ảnh tham chiếu (image-to-image / depth control), giữ nguyên bố cục.
Tủ ngăn kéo, hộp quà và túi rút **không** vẽ trong ảnh quầy, game vẽ riêng để chúng mở được.

## 4. Bộ 15 món pilot (đủ các món lộ nhiều ở tòa 1)

| File | Prompt riêng (ghép sau khối phong cách) |
| --- | --- |
| `bakery-0.webp` | a short golden baguette with three cream scored slashes, matte bread crust |
| `bakery-2.webp` | a cupcake with swirled cream frosting, red cherry, orange paper liner |
| `bakery-4.webp` | a donut with orange glaze and a few sprinkles |
| `drinks-0.webp` | a small glass bottle of orange juice with a coral cap and cream label, glossy |
| `drinks-1.webp` | a cup of bubble milk tea with tapioca pearls, green lid and coral straw, glossy |
| `fruits-0.webp` | a plump red apple with one leaf, glossy, sharp curved highlight |
| `fruits-2.webp` | a single ripe banana, glossy |
| `fruits-3.webp` | a strawberry with cream seeds and green cap, glossy |
| `sweets-0.webp` | a wrapped hard candy with yellow twisted ends, glossy |
| `ceramics-0.webp` | a terracotta teacup on a sage saucer, glazed ceramic |
| `plants-2.webp` | a sunflower in a small terracotta pot, matte vinyl toy |
| `plush-0.webp` | a navy blue plush whale with a cute simple face, soft fabric toy |
| `stationery-0.webp` | a yellow pencil with a coral eraser, matte |
| `sea-0.webp` | a coral scallop shell, matte, soft ridges |
| `lanterns-0.webp` | a round paper lantern, warm orange with a soft glowing center, red tassel |

## 5. Mở rộng ra đủ 72 món

- Id = `<nhóm>-<0..5>`, 12 nhóm: `bakery drinks stationery plush ceramics plants sea tools lanterns fruits sweets retro`.
  Thứ tự biến thể đúng như mảng `ART` trong `src/render/spriteAtlas.ts` (mỗi món có chú thích tên).
- Prompt = khối phong cách + "a/an <tên món>" + màu chủ đạo trùng bản Canvas + một từ chất liệu:
  - `glossy`: fruits, sweets, drinks, ceramics, lanterns, phao (`sea-3`).
  - `matte clay / vinyl toy`: bakery, plush, stationery, plants, sea, retro.
  - `two-tone wood and metal, thin diagonal sheen`: tools, mỏ neo (`sea-4`).
- Mặt, mắt, má hồng chỉ dành cho `plush-*`.
- Render cả bộ trong một phiên, cùng seed phong cách hoặc cùng ảnh tham chiếu, để đèn và góc nhìn đồng nhất.
- Kiểm tra sau khi thả ảnh: `npm run build && node scripts/shots.mjs`, rồi xem `grid-9.png`.
