# Prompt ảnh 3D cho Khu Phố Tí Hon

Game vẽ sẵn mọi thứ bằng Canvas 2D. Muốn nâng cấp hình thì thả ảnh WebP vào `public/assets/sprites/`,
khai tên trong `manifest.json`, chạy `npm run build`. Món nào khai thì dùng ảnh, món chưa khai vẫn vẽ Canvas. **Không cần sửa code.**

## 1. Khối phong cách (dán trước mọi prompt)

```
top-down soft 3D clay toy, seen from straight above with a slight 15 degree tilt, orthographic,
chunky rounded hand-sculpted shapes, smooth matte clay with a gentle satin highlight, warm pastel palette,
single soft key light from the top left, warm bounce light from the lower right,
one object centered, clean readable silhouette, no outline, no sticker border,
transparent background, no ground plane, no cast shadow, no text, no watermark, no logo
```

Negative prompt (nếu công cụ hỗ trợ):

```
flat vector, line art, hard black outline, white halo, photo, realistic grunge, face, eyes, blush,
background scenery, multiple unrelated objects, text, letters, cast shadow
```

## 2. Khổ ảnh

- 256×256 px, WebP nén (chất lượng 80–85), mục tiêu ≤ 15 KB mỗi ảnh.
- Nền trong suốt; vật chiếm khoảng 85–90% khung, canh giữa; không vẽ bóng đổ (game tự vẽ).
- Đèn luôn từ **góc trên bên trái**; render cả bộ trong một phiên, cùng seed hoặc cùng ảnh tham chiếu.

## 3. Quy tắc đặt tên (khớp `manifest.json`)

- Khóa trong `items`: `<chuỗi>-<cấp>` cho vật phẩm (`bake-1`), `gen-<máy>` cho Máy Sinh Đồ (`gen-oven`).
- Tên file = khóa + `.webp`. Chỉ được gồm chữ, số, `_`, `.`, `-`, không có thư mục con (tên khác sẽ bị bỏ qua).
- Chỉ khai những file đã có thật trong thư mục; khai thừa sẽ sinh request 404.
- `rooms` để trống: lõi Merge-2 không dùng ảnh phòng.

```json
{
  "version": 1,
  "items": {
    "gen-oven": "gen-oven.webp",
    "bake-1": "bake-1.webp",
    "tea-1": "tea-1.webp"
  },
  "rooms": {}
}
```

## 4. 6 Máy Sinh Đồ đại diện (Tòa 1)

Ghép: khối phong cách + prompt riêng + `, slightly larger base so it reads as a machine you can tap`.

| File | Tên trong game | Prompt riêng |
| --- | --- | --- |
| `gen-oven.webp` | Lò Nướng | a small rounded cream-and-coral bakery oven with an arched glowing window and two bread loaves inside |
| `gen-flourbin.webp` | Giỏ Bột | a woven wicker basket holding a cream flour sack and a few golden wheat stalks |
| `gen-kettle.webp` | Bếp Trà | a mint-green tea kettle on a tiny round stove with a soft puff of steam |
| `gen-bookcart.webp` | Tủ Sách Trà | a small light-wood bookcase with pastel books and one teacup on top |
| `gen-seedcart.webp` | Xe Hạt Giống | a tiny wooden garden cart with seed packets, sprouts and two round wheels |
| `gen-kiln.webp` | Lò Gốm | a dome-shaped terracotta pottery kiln with a warm orange opening and a small vase beside it |

## 5. Vật phẩm Tòa 1

**15 ảnh ưu tiên** (★): cấp 1–5 của ba chuỗi chính `bake`, `tea`, `flower`, là những món nằm trên bàn nhiều nhất.
Phần còn lại (cấp 6 và ba chuỗi phụ) làm sau, đủ 30 món của Tòa 1. Cấp càng cao thì hình càng nhiều chi tiết và to hơn trong khung.

| Ưu tiên | File | Tên trong game | Prompt riêng |
| :-: | --- | --- | --- |
| ★ | `bake-1.webp` | Lúa mì | three golden wheat ears tied with a small band, bakery, crust golden brown and cream palette |
| ★ | `bake-2.webp` | Bột | an open cream paper sack heaped with white flour, bakery, crust golden brown and cream palette |
| ★ | `bake-3.webp` | Khối bột | a smooth round ball of pale dough on a light wooden disc, bakery, crust golden brown and cream palette |
| ★ | `bake-4.webp` | Bánh sừng bò | a golden flaky croissant, bakery, crust golden brown and cream palette |
| ★ | `bake-5.webp` | Bánh kem | a round cream cake with pink frosting and a red cherry, bakery, crust golden brown and cream palette |
|  | `bake-6.webp` | Tháp bánh tiệc | a three-tier party cake tower with a star topper, bakery, crust golden brown and cream palette |
| ★ | `tea-1.webp` | Lá trà | two fresh green tea leaves, tea, mint green and amber palette |
| ★ | `tea-2.webp` | Nước nóng | a small pale-blue cup of hot water with a curl of steam, tea, mint green and amber palette |
| ★ | `tea-3.webp` | Trà đá | a clear glass of amber iced tea with ice cubes and a straw, tea, mint green and amber palette |
| ★ | `tea-4.webp` | Trà sữa | a cup of milk tea with tapioca pearls and a fat straw, tea, mint green and amber palette |
| ★ | `tea-5.webp` | Ấm trà | a rounded mint ceramic teapot with a lid knob, tea, mint green and amber palette |
|  | `tea-6.webp` | Mâm tiệc trà | a round tray with a teapot, two cups and small sweets, tea, mint green and amber palette |
| ★ | `flower-1.webp` | Hạt giống | a few plump seeds spilling from a small paper packet, flowers, soft pink and leaf green palette |
| ★ | `flower-2.webp` | Mầm | a two-leaf sprout in a little mound of soil, flowers, soft pink and leaf green palette |
| ★ | `flower-3.webp` | Nụ tulip | a closed pink tulip bud with two leaves, flowers, soft pink and leaf green palette |
| ★ | `flower-4.webp` | Bó hoa giấy | a small bouquet wrapped in cream kraft paper with a bow, flowers, soft pink and leaf green palette |
| ★ | `flower-5.webp` | Bình đất nung | a terracotta vase holding three bright flowers, flowers, soft pink and leaf green palette |
|  | `flower-6.webp` | Kệ khai trương | a tiered flower stand with a celebration ribbon, flowers, soft pink and leaf green palette |
|  | `candy-1.webp` | Viên kẹo | a wrapped hard candy with twisted ends, sweets, coral pink and lemon palette |
|  | `candy-2.webp` | Kẹo mút | a round swirl lollipop on a cream stick, sweets, coral pink and lemon palette |
|  | `candy-3.webp` | Lọ kẹo | a clear candy jar full of pastel candies with a coral lid, sweets, coral pink and lemon palette |
|  | `candy-4.webp` | Hộp kẹo | an open gift box filled with assorted candies, sweets, coral pink and lemon palette |
|  | `book-1.webp` | Thẻ đánh dấu | a ribbon bookmark with a tassel, books, lavender and cream palette |
|  | `book-2.webp` | Cuốn sách | one closed hardcover book, books, lavender and cream palette |
|  | `book-3.webp` | Chồng sách | a stack of three pastel books, books, lavender and cream palette |
|  | `book-4.webp` | Truyện tranh | an open storybook with a tiny pop-up star, books, lavender and cream palette |
|  | `ribbon-1.webp` | Cuộn ruy băng | a spool of satin ribbon, gifts, raspberry and gold palette |
|  | `ribbon-2.webp` | Nơ | a plump two-loop ribbon bow, gifts, raspberry and gold palette |
|  | `ribbon-3.webp` | Hộp quà | a square gift box with a bow, gifts, raspberry and gold palette |
|  | `ribbon-4.webp` | Chồng quà | a small pile of three gift boxes, gifts, raspberry and gold palette |

## 6. Tòa 2 và Tòa 3

Cùng khối phong cách và quy tắc tên. Chuỗi: `coffee feast clay ice shell cloud` (cấp 1–6), `cookie lamp brush card pearl wing` (cấp 1–4).
Máy: `gen-roaster gen-cookiejar gen-steamer gen-lampdesk gen-wheel gen-paintbox gen-icecart gen-postbox gen-tidepail gen-oyster gen-cloudpot gen-cocoon`.

## 7. Kiểm tra sau khi thả ảnh

```bash
npm run build && node scripts/shots.mjs /dev/shm/tls-shots
```

Bước "sprite thật thay hình Canvas" trong kịch bản tự thả một ảnh thử vào `dist/`, kiểm tra game dùng ảnh đó rồi trả `dist/` về như cũ;
bước cuối xác nhận không có request 404.
