// Bố cục mở màn soạn tay cho từng tiệm: chướng ngại và món mở được đặt để ghép domino từ giữa ra.
// Mỗi ô hai ký tự: kiểu + cấp. Kiểu: i món mở · p túi giấy · c thùng gỗ 1 nấc · d thùng gỗ 2 nấc · g chụp kính.
// Cấp: 1–6 là chuỗi chính, a–c là chuỗi phụ cấp 1–3. G1–G3 Máy Sinh Đồ, CV Máy Chế Biến, .. ô trống.
export const LAYOUTS: string[] = [
  // Tiệm 1 · 30% khóa, chỉ túi giấy
  `p3 p2 .. .. .. p2 p4
   p3 .. .. .. .. .. pb
   .. .. p1 p1 p1 .. ..
   .. .. i1 G1 i1 .. ..
   .. .. ia G2 ia .. ..
   .. .. pa i2 pa .. ..
   pb .. .. .. .. .. p3
   p4 p2 .. .. .. p2 p5`,
  // Tiệm 2 · giấy + thùng gỗ, Máy Chế Biến đầu tiên
  `pb p2 pa .. .. pa p3
   cb .. .. .. .. .. c2
   .. .. c1 p1 c1 .. ..
   pa CV i1 G1 i1 .. pa
   .. .. ia G2 ia .. ..
   .. .. p1 i2 p1 .. ..
   c2 .. .. c1 .. .. cb
   p3 p2 .. .. .. p2 p4`,
  // Tiệm 3 · thêm thùng 2 nấc
  `pc cb p2 .. .. c2 p4
   d3 .. .. .. .. .. d3
   .. .. ca p1 c1 .. ..
   p2 CV i1 G1 i1 .. p2
   .. .. ia G2 ia .. ..
   .. .. pa i2 pa .. ..
   c3 .. .. c2 .. .. c3
   p4 p3 .. .. .. pb p4`,
  // Tiệm 4 · thêm chụp kính
  `g3 c2 p2 .. p2 c2 g3
   db pa .. .. .. .. db
   .. .. c1 p1 c1 .. ..
   ga CV i1 G1 i1 .. ga
   .. .. ia G2 ia .. ..
   .. .. p1 i2 p1 .. p2
   cb .. .. ca .. .. c3
   g3 p2 .. .. .. .. p4`,
  // Tiệm 5
  `gb d2 pa .. pa d2 g3
   db pa .. .. .. pa d2
   .. .. c1 p1 c1 .. ..
   ga CV i1 G1 i1 .. ga
   .. .. ia G2 ia .. ..
   .. .. p1 i2 p1 .. p2
   c2 .. .. c1 .. .. cb
   gb p2 .. .. .. .. g4`,
  // Tiệm 6
  `g3 d2 p2 .. p2 d2 g3
   db pa .. .. .. pa db
   .. .. c1 p1 c1 .. ..
   ga CV i1 G1 i1 .. ga
   pa .. ia G2 ia .. ..
   .. .. p1 i2 p1 .. p2
   cb .. .. c1 .. .. cb
   g3 p2 .. .. .. .. g4`,
  // Tiệm 7 · hầm mở từ tâm
  `g3 d2 ga pa ga d2 g3
   db c1 .. .. .. ca db
   g2 .. c1 p1 c1 .. ga
   .. CV i1 G1 i1 .. ..
   .. .. ia G2 ia .. ..
   g2 .. p1 i2 p1 .. p2
   cb .. .. .. .. .. cb
   g3 g2 .. .. .. .. g4`,
  // Tiệm 8
  `gb d2 ga pa ga d2 g3
   db c1 .. .. .. ca db
   g2 .. d1 p1 d1 .. ga
   .. CV i1 G1 i1 .. ..
   .. .. ia G2 ia .. ..
   g2 .. p1 i2 p1 .. pa
   cb .. .. .. .. .. cb
   gb g2 .. .. .. g2 g4`,
  // Tiệm 9
  `g3 d2 ga ga ga d2 g3
   db ca .. .. .. ca db
   g2 .. d1 p1 d1 .. ga
   .. CV i1 G1 i1 .. ..
   .. .. ia G2 ia .. ..
   g2 .. p1 i2 p1 .. p2
   cb .. .. c1 .. .. c3
   g3 gb .. .. .. g2 g4`,
];

/** Phố Đêm: ba máy, chướng ngại xoay vòng giữa ba tiệm đang mở */
export const NIGHT_LAYOUT = `gb d2 ga ga ga d2 gb
   db c1 .. .. .. c1 d2
   g2 .. c1 p1 c1 .. g2
   p1 CV i1 G1 i1 .. pa
   pa .. i1 G2 i1 .. ..
   .. .. i1 G3 i1 .. ..
   c2 .. .. .. .. .. cb
   gb .. .. pa .. .. g3`;
