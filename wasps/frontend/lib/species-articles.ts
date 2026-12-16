/**
 * Nội dung bài viết dài cho trang Các loài ong.
 * "recall" và "confusedWith" lấy từ ma trận nhầm lẫn trên 135 ảnh kiểm tra
 * (train_hornet/runs_v2/hornet_7species_test_eval/confusion_matrix_normalized.png).
 */
export interface SpeciesArticle {
  key: string;
  english: string;
  facts: { label: string; value: string }[];
  lead: string;
  identify: string[];
  behavior: string[];
  impactTitle: string;
  impact: string[];
  actions: string[];
  model: { recall: number; confusedWith?: string; note: string };
}

export const SPECIES_ARTICLES: Record<string, SpeciesArticle> = {
  Vespa_velutina: {
    key: "Vespa_velutina",
    english: "Asian hornet, yellow-legged hornet",
    facts: [
      { label: "Kích thước", value: "Thợ 20–25 mm, chúa tới 30 mm" },
      { label: "Phân bố gốc", value: "Nam Trung Quốc, Đông Nam Á, có ở Việt Nam" },
      { label: "Làm tổ", value: "Tổ giấy lớn trên cành cây cao, mái nhà" },
      { label: "Mùa đáng lo", value: "Cuối hè sang thu" },
    ],
    lead:
      "Đây là loài được nhắc tới nhiều nhất khi nói về ong bắp cày hại ong mật. Ở châu Âu nó là loài xâm lấn: được ghi nhận lần đầu ở Pháp vào giữa những năm 2000, có lẽ theo một chuyến hàng gốm từ châu Á, rồi lan ra nhiều nước. Ở Việt Nam đây là loài bản địa và người nuôi ong gặp nó quanh năm, nhiều nhất vào cuối mùa.",
    identify: [
      "Ong bắp cày chân vàng nhỏ hơn các loài Vespa khác và có màu tối hơn hẳn. Phần ngực gần như đen hoặc nâu sẫm như nhung. Bụng cũng sẫm màu, các đốt có viền vàng mảnh, riêng đốt thứ tư có một dải vàng cam rộng rất dễ thấy.",
      "Dấu hiệu chắc chắn nhất nằm ở chân: phần cuối của sáu chân có màu vàng tươi, như đi tất vàng. Mặt màu vàng cam. Khi bay lơ lửng trước cửa tổ, dải vàng ở bụng và đôi chân vàng là hai điểm để nhận ra nó từ xa.",
    ],
    behavior: [
      "Loài này săn ong mật theo kiểu đón lõng. Từng con bay lơ lửng cách cửa tổ khoảng nửa mét, quay mặt về phía tổ, chờ ong thợ mang phấn hoa bay về rồi lao tới chộp lấy. Chúng mang con mồi lên cành cây gần đó, cắt bỏ đầu và bụng, chỉ giữ phần ngực giàu cơ để mang về nuôi ấu trùng.",
      "Một tổ trưởng thành có thể có hàng nghìn ong thợ vào cuối mùa, nên số con kéo đến trại tăng dần theo thời gian. Ban đầu chỉ vài con, về sau có thể hàng chục con cùng vây một dãy thùng.",
    ],
    impactTitle: "Mối đe doạ với đàn ong",
    impact: [
      "Thiệt hại lớn nhất không phải là số ong bị bắt mà là đàn ong bị \"tê liệt\". Thấy ong bắp cày lượn trước cửa, ong thợ không dám bay ra lấy mật, tụ lại ở cửa tổ để canh. Đàn ngừng thu mật và phấn đúng vào lúc cần tích trữ cho mùa sau, yếu dần và có thể sụp đổ dù không bị tấn công trực tiếp vào trong tổ.",
      "Đàn đã yếu còn có thể bị ong bắp cày vào hẳn trong thùng để lấy ấu trùng và mật.",
    ],
    actions: [
      "Thu hẹp cửa tổ hoặc lắp lưới chắn có mắt vừa đủ cho ong mật chui qua, để ong thợ đi lại an toàn hơn.",
      "Ghi lại trạm nào báo nhiều nhất. Ong bắp cày thường bay về tổ theo một hướng cố định, nên trạm báo nhiều gợi ý tổ của chúng nằm ở phía đó.",
      "Tìm và nhờ người có kinh nghiệm xử lý tổ trong bán kính vài trăm mét. Đây là cách duy nhất chặn được nguồn ong.",
      "Chỉ đặt bẫy mồi khi cần và dùng loại bẫy có lỗ thoát cho côn trùng nhỏ, tránh bẫy nhầm côn trùng có ích.",
    ],
    model: {
      recall: 0.53,
      confusedWith: "ong bắp cày châu Âu (26%)",
      note: "Hai loài có thân hình gần giống nhau khi chụp nghiêng. Vì ong bắp cày châu Âu cũng thuộc diện cảnh báo, nhầm giữa hai loài vẫn khiến trạm báo. Máy chủ còn chạy thêm một mô hình chuyên cho hai loài này để giảm bỏ sót.",
    },
  },

  Vespa_mandarinia: {
    key: "Vespa_mandarinia",
    english: "Northern giant hornet",
    facts: [
      { label: "Kích thước", value: "Thợ 35–40 mm, chúa tới 50–55 mm" },
      { label: "Phân bố gốc", value: "Đông Á: Nhật Bản, Hàn Quốc, Trung Quốc và vùng lân cận" },
      { label: "Làm tổ", value: "Dưới đất, trong hang chuột cũ, gốc cây mục" },
      { label: "Mùa đáng lo", value: "Cuối hè, đầu thu" },
    ],
    lead:
      "Loài ong bắp cày lớn nhất thế giới. Chỉ cần thấy một con, người nuôi ong đã có lý do để lo, vì cách tấn công theo bầy của nó có thể xoá sổ một đàn ong mật chỉ trong vài giờ.",
    identify: [
      "Kích thước là đặc điểm nổi bật nhất: một con ong thợ đã dài gần bằng ngón tay cái người lớn. Đầu rất to, màu vàng cam, hai mắt kép nhỏ so với đầu. Ngực nâu sẫm. Bụng có các khoang vàng cam xen nâu đen rõ rệt.",
      "Khi bay, tiếng vo vo trầm và to hơn hẳn các loài khác. Trên ảnh camera, nếu thiếu vật so sánh, nó dễ bị nhìn nhầm với ong bắp cày châu Âu.",
    ],
    behavior: [
      "Không giống ong bắp cày chân vàng săn từng con, loài này có một giai đoạn tấn công tập thể. Đầu tiên một con trinh sát tìm được đàn ong và để lại mùi đánh dấu quanh cửa tổ. Sau đó đồng loại kéo đến, cắn chết ong thợ hàng loạt rồi chiếm tổ để lấy ấu trùng và nhộng mang về.",
      "Ong mật châu Á (Apis cerana) có cách tự vệ riêng: hàng trăm con bu lại thành một khối bao quanh kẻ tấn công và rung cơ để tăng nhiệt, làm nó chết vì nóng. Ong mật châu Âu (Apis mellifera), giống được nuôi nhiều để lấy mật, gần như không có cách tự vệ này.",
    ],
    impactTitle: "Mối đe doạ với đàn ong",
    impact: [
      "Vài chục con có thể giết hàng chục nghìn ong thợ trong một buổi. Khi đợt tấn công tập thể đã bắt đầu thì rất khó cứu đàn, nên thời điểm quý giá nhất là khi mới thấy con trinh sát đầu tiên.",
      "Loài này cũng nguy hiểm cho người: nọc nhiều và vết đốt rất đau. Không tự xử lý tổ nếu không có đồ bảo hộ chuyên dụng.",
    ],
    actions: [
      "Xử lý ngay từ con trinh sát đầu tiên, không chờ thêm cảnh báo.",
      "Thu hẹp cửa tổ, lắp lưới chắn có mắt nhỏ hơn thân ong bắp cày khổng lồ.",
      "Báo cho người có kinh nghiệm hoặc cơ quan địa phương để tìm và diệt tổ dưới đất.",
      "Không đứng gần đàn đang bị tấn công khi không có đồ bảo hộ.",
    ],
    model: {
      recall: 0.44,
      confusedWith: "ong bắp cày châu Âu (25%)",
      note: "Ảnh huấn luyện của loài này ít và chụp ở nhiều cỡ khác nhau nên mô hình chưa phân biệt tốt kích thước. Khi bị nhận thành ong bắp cày châu Âu, trạm vẫn báo ở mức cần theo dõi chứ không bỏ qua.",
    },
  },

  Vespa_tropica: {
    key: "Vespa_tropica",
    english: "Greater banded hornet",
    facts: [
      { label: "Kích thước", value: "Khoảng 25–30 mm" },
      { label: "Phân bố gốc", value: "Nam Á và Đông Nam Á, phổ biến ở Việt Nam" },
      { label: "Làm tổ", value: "Hốc cây, bụi rậm, đôi khi dưới đất" },
      { label: "Mùa đáng lo", value: "Mùa khô và cuối mùa mưa" },
    ],
    lead:
      "Ong vò vẽ dải vàng là loài bản địa quen thuộc ở các vườn cây ăn quả và vùng đồi Việt Nam. Nó không nổi tiếng như hai loài trên nhưng là kẻ săn ong mật thường gặp nhất ở nhiều trại ong trong nước.",
    identify: [
      "Toàn thân đen bóng, gần như không có lông. Điểm nhận dạng gần như duy nhất là một dải vàng cam rất rộng ở đốt bụng thứ hai, ngay sau eo, như một chiếc thắt lưng. Các đốt còn lại đen tuyền.",
      "Cánh màu nâu khói. Đầu có thể nâu đỏ hoặc vàng nâu tuỳ vùng.",
    ],
    behavior: [
      "Loài này chuyên săn các loài ong và tò vò khác, đặc biệt hay phá tổ ong vò vẽ nhỏ để lấy ấu trùng. Với ong mật, nó vừa bắt ong thợ ở cửa tổ vừa có thể tấn công vào trong thùng ở những đàn yếu.",
      "Tổ thường nằm ở chỗ khuất như hốc cây hay bụi rậm nên khó phát hiện hơn tổ treo của ong bắp cày chân vàng.",
    ],
    impactTitle: "Mối đe doạ với đàn ong",
    impact: [
      "Gây hao hụt ong thợ đều đặn và làm đàn ong căng thẳng. Đàn yếu hoặc đàn mới chia có thể bị phá tổ để lấy ấu trùng.",
    ],
    actions: [
      "Lắp lồng hoặc lưới chắn trước cửa thùng ở các dãy hay bị báo.",
      "Kiểm tra bụi rậm và cây có hốc quanh trại để tìm tổ, nhờ người có kinh nghiệm di dời.",
      "Ưu tiên bảo vệ đàn yếu và đàn mới chia.",
    ],
    model: {
      recall: 0.72,
      confusedWith: "không nhận ra, coi là nền (17%)",
      note: "Thân đen và dải vàng đơn giản giúp mô hình nhận loài này khá tốt. Lỗi chủ yếu là bỏ sót khi con ong nhỏ trong khung hình hoặc lẫn vào nền tối.",
    },
  },

  Vespa_crabro: {
    key: "Vespa_crabro",
    english: "European hornet",
    facts: [
      { label: "Kích thước", value: "Thợ 25–30 mm, chúa tới 35 mm" },
      { label: "Phân bố gốc", value: "Châu Âu và một phần châu Á" },
      { label: "Làm tổ", value: "Hốc cây rỗng, vách tường, mái nhà" },
      { label: "Mùa đáng lo", value: "Hè và thu, cả ban đêm" },
    ],
    lead:
      "Ong bắp cày châu Âu to và trông dữ, nhưng ít đe doạ đàn ong mật khoẻ hơn các loài Vespa châu Á. Hệ thống xếp nó ở mức cần theo dõi: báo để người nuôi ong biết, không coi là khẩn cấp.",
    identify: [
      "Đầu và ngực màu nâu đỏ, khác hẳn ngực đen của ong bắp cày chân vàng. Bụng vàng tươi với các vệt nâu đen hình giọt nước ở mỗi đốt. Đầu phía trước màu vàng.",
      "So với ong vàng (Vespula), nó lớn hơn gần gấp đôi và có màu nâu đỏ chứ không đen.",
    ],
    behavior: [
      "Ăn nhiều loại côn trùng: ruồi, châu chấu, bướm, và cả ong mật khi có dịp. Nó thường bắt ong lẻ trên hoa hoặc gần tổ chứ không vây tổ một cách có hệ thống.",
      "Một điểm đặc biệt: loài này hoạt động cả ban đêm và bị ánh đèn thu hút, nên hay xuất hiện ở trại ong có đèn chiếu sáng.",
    ],
    impactTitle: "Mối đe doạ với đàn ong",
    impact: [
      "Thiệt hại thường nhỏ với đàn khoẻ. Đáng lo khi số lần xuất hiện tăng nhanh, vì điều đó cho thấy có tổ ở gần.",
    ],
    actions: [
      "Theo dõi số lần xuất hiện trong trang Phân tích. Chỉ hành động khi số lần tăng rõ.",
      "Tắt hoặc che đèn gần các dãy thùng vào ban đêm.",
      "Thu hẹp cửa tổ ở các đàn yếu.",
    ],
    model: {
      recall: 0.79,
      confusedWith: "ong bắp cày chân vàng (11%)",
      note: "Ngực nâu đỏ là đặc điểm rõ nên đây là một trong những loài mô hình nhận tốt nhất. Mô hình cũng hay gán nhầm các loài Vespa khác thành loài này. Vì đây cũng là loài được cảnh báo nên kiểu nhầm đó không làm trạm bỏ qua ong bắp cày.",
    },
  },

  Vespula_sp: {
    key: "Vespula_sp",
    english: "Yellowjackets",
    facts: [
      { label: "Kích thước", value: "Khoảng 10–16 mm" },
      { label: "Phân bố", value: "Rộng khắp vùng ôn đới, có ở miền núi phía Bắc" },
      { label: "Làm tổ", value: "Dưới đất, hốc tường, gốc cây" },
      { label: "Mùa đáng lo", value: "Cuối mùa, khi hoa ít" },
    ],
    lead:
      "Ong vàng hay ong đất là nhóm ong nhỏ, sặc sỡ, thường bị nhầm với ong mật. Chúng ít khi săn ong mật một cách chủ động nhưng là kẻ cướp mật thường gặp ở những đàn yếu.",
    identify: [
      "Nhỏ cỡ ong mật nhưng gần như không có lông, thân bóng. Màu vàng chanh tươi xen hoa văn đen sắc nét, thường có các chấm hoặc hình mũi tên đen trên từng đốt bụng.",
      "Khác ong mật ở chỗ eo thắt rõ, thân trơn bóng và bay nhanh, giật cục hơn.",
    ],
    behavior: [
      "Vừa săn côn trùng nhỏ vừa ăn đồ ngọt: trái cây chín, nước đường, mật. Cuối mùa, khi hoa ít và tổ ong vàng lớn nhất, chúng tìm đến các thùng ong để lẻn vào lấy mật.",
    ],
    impactTitle: "Mối đe doạ với đàn ong",
    impact: [
      "Đàn khoẻ thường tự đuổi được. Đàn yếu, đàn mới chia hoặc thùng có khe hở có thể bị cướp mật liên tục và suy kiệt.",
    ],
    actions: [
      "Dọn sạch mật, sáp và nước đường rơi vãi quanh trại, nhất là sau khi lấy mật hoặc cho ăn.",
      "Thu hẹp cửa ở các đàn yếu và bịt các khe hở của thùng.",
    ],
    model: {
      recall: 0.86,
      confusedWith: "không nhận ra, coi là nền (14%)",
      note: "Đây là loài mô hình nhận tốt nhất nhờ màu vàng đen tương phản mạnh. Hệ thống chỉ ghi vào nhật ký và không gửi cảnh báo cho loài này.",
    },
  },

  Apis_mellifera: {
    key: "Apis_mellifera",
    english: "Honey bee",
    facts: [
      { label: "Kích thước", value: "Thợ 12–15 mm" },
      { label: "Ở Việt Nam", value: "Ong ngoại Apis mellifera và ong nội Apis cerana" },
      { label: "Làm tổ", value: "Trong thùng nuôi hoặc hốc cây" },
      { label: "Vai trò", value: "Đối tượng cần bảo vệ" },
    ],
    lead:
      "Ong mật chính là đàn ong mà cả hệ thống được làm ra để bảo vệ. Mô hình phải nhận ra chúng thật đúng, vì mỗi lần nhầm ong mật thành ong bắp cày là một cảnh báo vô ích, và người nuôi ong sẽ dần bỏ qua cảnh báo.",
    identify: [
      "Thân thon, phủ lông tơ màu vàng nâu, dày nhất ở ngực. Bụng có các sọc nâu hổ phách và nâu sẫm xen nhau, màu dịu chứ không vàng chói như ong vàng.",
      "Ong ngoại (Apis mellifera) thường lớn hơn và vàng hơn. Ong nội (Apis cerana) nhỏ hơn, màu sẫm hơn và có tập tính tự vệ tốt hơn trước ong bắp cày.",
    ],
    behavior: [
      "Ong thợ bay ra vào cửa tổ liên tục suốt ngày nắng để lấy mật, phấn và nước. Lượng ong ra vào là dấu hiệu sức khoẻ của đàn: cửa tổ vắng vào giữa ngày đẹp trời thường là có chuyện.",
    ],
    impactTitle: "Vai trò",
    impact: [
      "Ngoài mật, ong mật thụ phấn cho rất nhiều cây trồng như nhãn, vải, cà phê, cây ăn quả. Bảo vệ đàn ong cũng là bảo vệ năng suất của các vườn xung quanh.",
    ],
    actions: [
      "Không cần làm gì. Trạm ghi nhận ong mật để biết đàn vẫn đang hoạt động bình thường và để kiểm tra mô hình không báo nhầm.",
    ],
    model: {
      recall: 0.39,
      confusedWith: "không nhận ra, coi là nền (43%)",
      note: "Đây là điểm yếu lớn nhất của mô hình hiện tại. Ảnh ong mật thường có rất nhiều con chồng lên nhau nên khung gán nhãn khó chính xác. Lỗi chủ yếu là bỏ sót chứ không phải nhầm thành ong bắp cày, nên ít gây báo động sai.",
    },
  },

  Bombus_sp: {
    key: "Bombus_sp",
    english: "Bumblebees",
    facts: [
      { label: "Kích thước", value: "Khoảng 15–25 mm" },
      { label: "Ở Việt Nam", value: "Chủ yếu vùng núi phía Bắc" },
      { label: "Làm tổ", value: "Tổ nhỏ dưới đất, trong đám cỏ" },
      { label: "Vai trò", value: "Côn trùng thụ phấn có lợi" },
    ],
    lead:
      "Ong nghệ to tròn, lông dày và hiền lành. Chúng không hại ong mật, và là một trong những côn trùng thụ phấn quan trọng nhất ở vùng khí hậu mát.",
    identify: [
      "Thân tròn mập, phủ lông dày như nhung, thường đen xen các dải vàng, cam hoặc trắng ở cuối bụng. Bay chậm, tiếng vo vo trầm.",
      "Không nên nhầm với ong bắp cày khổng lồ: ong nghệ tròn và nhiều lông, còn ong bắp cày thân dài, bóng và có eo thắt rõ.",
    ],
    behavior: [
      "Đàn nhỏ, chỉ vài chục đến vài trăm con. Ong nghệ có thể rung cơ bay để làm hoa nhả phấn, một cách thụ phấn mà ong mật không làm được. Đây là lý do chúng được dùng để thụ phấn cho cà chua trong nhà kính ở nhiều nước.",
    ],
    impactTitle: "Vai trò",
    impact: [
      "Hoàn toàn có lợi cho trại ong và vườn cây xung quanh.",
    ],
    actions: ["Không cần làm gì. Hệ thống không gửi cảnh báo cho loài này."],
    model: {
      recall: 0.29,
      confusedWith: "ong mật (18%) hoặc bỏ sót (35%)",
      note: "Ong nghệ và ong mật đều nhiều lông và hay chụp trên hoa nên mô hình còn nhầm giữa hai loài. Vì cả hai đều không được cảnh báo, kiểu nhầm này không ảnh hưởng tới người nuôi ong.",
    },
  },
};
