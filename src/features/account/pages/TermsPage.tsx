import type { CooperativeInfo } from "@/features/account/models/CooperativeInfo";

import { ManagePage } from "@/components/ManagePage/ManagePage";
import { COOPERATIVE } from "@/constants/cooperative";
import { publicCooperative } from "@/features/account/services/cooperativeService";
import { cooperativeInfo } from "@/features/account/utils/cooperativeInfo";
import { useLoad } from "@/hooks/useLoad";

/** Ngày cập nhật cuối của văn bản; sửa nội dung thì đổi ngày này và báo trước cho Người dùng theo mục 10.2. */
const UPDATED_AT = "07/12/2026";

/** Số thứ tự của các ý liệt kê trong một khoản, như văn bản của Zalo: (i), (ii)... */
const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];

/**
 * Nội dung theo khung "Thỏa thuận sử dụng dịch vụ Zalo" (zalo.vn/dieukhoan, cập nhật 28/08/2026): mục đánh số có tiêu đề, khoản
 * 1.1, 1.2, liệt kê (i), (ii); bỏ các mục chỉ Zalo mới có (tìm kiếm, dịch vụ tính phí, AI). Mỗi câu phải đúng với những gì app
 * và máy chủ đang làm: đổi luồng liên kết, quyền xin của Zalo, dữ liệu gửi đi hay cách thanh toán thì sửa mục tương ứng ở đây.
 */
function sections(info: CooperativeInfo) {
  const app = `Mini App “${COOPERATIVE.appName}”`;
  return [
    {
      title: "Giới Thiệu",
      clauses: [
        `Thỏa Thuận Sử Dụng này (sau đây gọi là “Thỏa Thuận”) quy định việc sử dụng ${app} (sau đây gọi là “Mini App”) do ${COOPERATIVE.name} cung cấp trên nền tảng Zalo Mini App. Thỏa Thuận gồm các điều khoản dưới đây và Chính sách bảo mật ở mục “Chính sách bảo mật” trong Mini App.`,
        "Khi sử dụng Mini App, Người dùng được hiểu là đã đọc, đã hiểu và đồng ý với Thỏa Thuận này. Nếu không đồng ý với bất kỳ điều khoản nào, Người dùng vui lòng ngừng sử dụng Mini App hoặc liên hệ Chúng Tôi theo Mục 12 để được giải đáp.",
        "Mini App chạy trên nền tảng Zalo Mini App của Công ty TNHH Zalo Platforms. Zalo không phải là bên bán hàu và không tham gia giao dịch giữa Chúng Tôi và Thương lái. Việc sử dụng tài khoản Zalo còn tuân theo Thỏa thuận sử dụng dịch vụ Zalo.",
        "Chúng Tôi có thể nâng cấp, thay đổi hoặc bổ sung tính năng của Mini App. Khi cần tạm ngừng Mini App để bảo trì, Chúng Tôi thông báo trước trong Mini App, trừ trường hợp phải xử lý sự cố khẩn cấp.",
      ],
    },
    {
      title: "Định Nghĩa",
      clauses: [
        `“Chúng Tôi” hoặc “HTX”: ${COOPERATIVE.name}, mã số thuế ${COOPERATIVE.taxCode}, địa chỉ ${info.address}.`,
        "“Người dùng” hoặc “Bạn”: người truy cập và sử dụng Mini App, gồm Người tra cứu, Nhân viên và Thương lái.",
        "“Người tra cứu”: người quét mã QR hoặc mở đường link truy xuất để xem nguồn gốc hàu, không cần tài khoản.",
        "“Nhân viên”: Chủ HTX, quản lý vùng nuôi và nhân viên được Chúng Tôi cấp Tài khoản và phân quyền.",
        "“Thương lái”: khách mua hàu của HTX có Tài khoản thương lái, do HTX tạo hoặc duyệt từ yêu cầu gửi qua Mini App.",
        "“Tài khoản”: tài khoản trong hệ thống quản lý của HTX, do HTX tạo hoặc duyệt, dùng trên Mini App sau khi đã Liên kết tài khoản.",
        "“Liên kết tài khoản”: việc gắn tài khoản Zalo của Người dùng với Tài khoản một lần, bằng số điện thoại Zalo.",
        "“Thông tin truy xuất”: thông tin nguồn gốc của một lô hàu do HTX công bố, gồm vùng nuôi, bè, ngày thả giống, ngày thu hoạch, ảnh bè và ảnh thu hoạch.",
        "“Dữ liệu cá nhân”: thông tin gắn với một người cụ thể hoặc giúp xác định một người cụ thể, như họ tên, số điện thoại, mã định danh Zalo, vị trí, hình ảnh.",
        "Các từ, cụm từ khác được hiểu như định nghĩa tại Thỏa Thuận này.",
      ],
    },
    {
      title: "Tài Khoản Và Liên Kết Tài Khoản",
      clauses: [
        "Tra cứu nguồn gốc hàu không cần tài khoản, không cần đăng nhập và không cần cấp quyền.",
        "Các chức năng quản lý chỉ dành cho Nhân viên và Thương lái có Tài khoản. Mini App không có đăng ký hay đăng nhập bằng mật khẩu. Người dùng bấm “Liên kết tài khoản” một lần; Zalo hỏi ý kiến Người dùng trước khi chia sẻ số điện thoại; Chúng Tôi dùng số đó để đối chiếu với hồ sơ đã đăng ký tại HTX. Liên kết xong, các lần sau mở Mini App sẽ vào thẳng, không phải đăng nhập lại.",
        "Thương lái có số điện thoại chưa có trong hồ sơ của HTX có thể gửi yêu cầu cấp tài khoản, kèm họ tên và lời nhắn. Tài khoản ở trạng thái chờ duyệt cho tới khi Chủ HTX duyệt. Chủ HTX có thể từ chối và ghi lý do; Thương lái xem được lý do và có thể gửi lại yêu cầu.",
        "Người dùng chỉ dùng được các chức năng theo vai trò và vùng nuôi được HTX phân công. HTX có thể thay đổi hoặc thu hồi quyền khi phân công công việc thay đổi.",
        "Người dùng tự bảo vệ điện thoại và tài khoản Zalo của mình. Khi mất điện thoại hoặc nghi người khác dùng Tài khoản của mình, Người dùng báo ngay cho Chúng Tôi để khóa Tài khoản hoặc hủy liên kết. Chúng Tôi không chịu trách nhiệm về thiệt hại phát sinh do Người dùng để người khác sử dụng điện thoại hoặc tài khoản Zalo của mình.",
        "Người dùng có thể đăng xuất hoặc hủy liên kết Zalo bất kỳ lúc nào ở mục Tài khoản. Đăng xuất chỉ kết thúc phiên trên điện thoại đang dùng. Hủy liên kết gỡ Zalo khỏi Tài khoản và đăng xuất Tài khoản trên mọi điện thoại đã liên kết.",
      ],
    },
    {
      title: "Hành Vi Vi Phạm",
      clauses: [
        {
          text: "Khi sử dụng Mini App, Người dùng bị nghiêm cấm thực hiện hoặc yêu cầu, chỉ đạo người khác thực hiện các hành vi sau:",
          items: [
            "Dùng Tài khoản hoặc tài khoản Zalo của người khác, cho người khác dùng Tài khoản của mình, hoặc mạo danh người khác;",
            "Nhập thông tin sai sự thật, như số cân, giờ làm, nhật ký nuôi, chỉ số nước, ảnh không đúng thực tế;",
            "Chấm công thay người khác, quét mã điểm danh hộ, làm sai lệch vị trí của điện thoại khi chấm công;",
            "Làm giả, sửa, che mã QR truy xuất của HTX, hoặc dùng mã QR, Thông tin truy xuất của HTX cho sản phẩm không do HTX cung cấp;",
            "Sao chép, bán, chuyển giao hoặc công bố dữ liệu nội bộ của HTX như giá bán, công nợ, thông tin khách hàng, nhân viên cho người không có quyền;",
            "Truy cập trái phép, dò quét, dịch ngược, can thiệp vào Mini App hoặc máy chủ của HTX; dùng công cụ tự động; phát tán mã độc;",
            "Dùng Mini App để lừa đảo, xúc phạm, quấy rối người khác, xâm phạm quyền sở hữu trí tuệ hoặc thực hiện hành vi trái pháp luật khác;",
            "Vi phạm chính sách của Zalo Mini App, Thỏa thuận sử dụng dịch vụ Zalo hoặc quy định khác của pháp luật.",
          ],
        },
      ],
    },
    {
      title: "Thu Thập, Sử Dụng Và Bảo Vệ Dữ Liệu Cá Nhân",
      clauses: [
        "Chúng Tôi chỉ thu thập và xử lý Dữ liệu cá nhân trong phạm vi cần thiết cho các chức năng của Mini App, đúng mục đích đã thông báo. Chi tiết xem thêm tại mục “Chính sách bảo mật” trong Mini App.",
        {
          text: "Dữ liệu Chúng Tôi thu thập và mục đích sử dụng:",
          items: [
            "Mã định danh Zalo của Người dùng trong Mini App: nhận ra Tài khoản đã liên kết để Người dùng không phải đăng nhập lại;",
            "Số điện thoại Zalo, chỉ khi Người dùng bấm “Liên kết tài khoản” và đồng ý chia sẻ trên hộp thoại của Zalo: đối chiếu với hồ sơ đã đăng ký tại HTX;",
            "Họ tên, số điện thoại, email, vai trò, vùng nuôi trong hồ sơ do HTX lập hoặc do Thương lái gửi khi yêu cầu tài khoản: quản lý công việc, đơn hàng, công nợ và gửi thông báo;",
            "Vị trí của điện thoại, chỉ khi Nhân viên quét mã điểm danh và đồng ý chia sẻ vị trí: kiểm tra Nhân viên có mặt tại nơi làm việc khi chấm công. Nếu Nhân viên từ chối, lần quét vẫn được ghi lại để Nhân viên gửi yêu cầu chấm công cho người quản lý xem xét;",
            "Mã máy ngẫu nhiên do Mini App tạo trên điện thoại, gửi kèm mỗi lần quét điểm danh; máy chủ chỉ lưu bản mã hóa một chiều của mã này: kiểm tra lần chấm công;",
            "Ảnh do Người dùng tự chụp hoặc chọn, như ảnh nhật ký nuôi, bè, thu hoạch, chỉ số nước, giấy tờ vùng nuôi, khiếu nại chất lượng: lưu làm chứng từ công việc. Một số ảnh được đọc tự động để điền sẵn số liệu; Người dùng kiểm tra lại trước khi lưu;",
            "Ảnh Thương lái trong hồ sơ khách hàng: giúp Nhân viên nhận ra Thương lái khi giao nhận hàng ở cảng;",
            "Dữ liệu Người dùng nhập khi làm việc, như chấm công, nghỉ phép, phiếu cân, yêu cầu mua, hóa đơn, thanh toán, khiếu nại: thực hiện công việc và giao dịch giữa HTX và Người dùng;",
            "Phiên đăng nhập và lựa chọn cỡ chữ, lưu trong bộ nhớ của Zalo trên điện thoại: để lần sau mở Mini App không phải làm lại.",
          ],
        },
        "Mini App không xin quyền ngay khi vừa mở. Mini App chỉ hỏi khi Người dùng dùng chức năng cần quyền đó và có giải thích lý do. Người dùng có quyền từ chối; các chức năng không cần quyền đó vẫn dùng được bình thường. Người dùng có thể đổi lựa chọn trong phần cài đặt quyền của Zalo.",
        "Ảnh bè và ảnh thu hoạch có thể hiện trên trang truy xuất công khai khi HTX công bố lô hàu. Trang truy xuất không hiện người mua, nhân viên, giá bán hay khối lượng.",
        {
          text: "Chúng Tôi không bán Dữ liệu cá nhân. Chúng Tôi chỉ chia sẻ dữ liệu trong các trường hợp sau:",
          items: [
            "Nhân viên của HTX được phân quyền xem dữ liệu cần cho công việc của mình;",
            "Zalo, để thực hiện thanh toán qua trang thanh toán của Zalo và gửi thông báo qua Zalo;",
            "Cổng thanh toán payOS, chỉ gồm mã đơn và số tiền cần thanh toán; Chúng Tôi không gửi họ tên, số điện thoại lấy từ Zalo cho payOS;",
            "Cơ quan nhà nước có thẩm quyền, theo yêu cầu đúng quy định của pháp luật;",
            "Trường hợp khác khi có sự đồng ý của Người dùng.",
          ],
        },
        "Dữ liệu được lưu trên máy chủ đặt tại Việt Nam. Dữ liệu hoạt động được lưu ít nhất 12 tháng; hợp đồng, hóa đơn, phiếu cân, chứng từ thanh toán được lưu ít nhất 03 năm, hoặc lâu hơn nếu pháp luật về kế toán, thuế yêu cầu.",
        "Khi ngừng vận hành Mini App, Chúng Tôi xóa dữ liệu Người dùng thu thập qua Mini App trong vòng 24 giờ, trừ chứng từ mà pháp luật buộc phải lưu.",
        "Chúng Tôi bảo vệ dữ liệu bằng kết nối mã hóa, phiên đăng nhập có thời hạn, phân quyền theo vai trò và vùng nuôi, và ghi lại lịch sử các thao tác quan trọng. Người dùng nên đặt khóa màn hình cho điện thoại và không chia sẻ điện thoại cho người khác dùng Mini App.",
      ],
    },
    {
      title: "Các Trường Hợp Xử Lý Dữ Liệu Cá Nhân Không Cần Sự Đồng Ý Của Người Dùng",
      clauses: [
        {
          text: "Chúng Tôi có thể xử lý Dữ liệu cá nhân mà không cần sự đồng ý của Người dùng trong các trường hợp pháp luật cho phép, gồm:",
          items: [
            "Cần thiết để bảo vệ tính mạng, sức khỏe của Người dùng hoặc người khác trong tình huống khẩn cấp;",
            "Thực hiện hợp đồng, thỏa thuận mua bán, lao động giữa Người dùng và HTX;",
            "Thực hiện nghĩa vụ của HTX theo quy định của pháp luật, như lưu chứng từ kế toán, kê khai thuế;",
            "Phục vụ hoạt động của cơ quan nhà nước có thẩm quyền theo quy định của pháp luật;",
            "Các trường hợp khác theo quy định của pháp luật về bảo vệ dữ liệu cá nhân.",
          ],
        },
      ],
    },
    {
      title: "Quyền Và Nghĩa Vụ Của Chủ Thể Dữ Liệu Cá Nhân",
      clauses: [
        {
          text: "Người dùng có các quyền sau đối với Dữ liệu cá nhân của mình:",
          items: [
            "Được biết dữ liệu nào được thu thập và dùng vào việc gì;",
            "Đồng ý hoặc không đồng ý, và rút lại sự đồng ý chia sẻ số điện thoại, vị trí trong phần cài đặt quyền của Zalo;",
            "Xem và yêu cầu sửa dữ liệu: tên hiển thị sửa trực tiếp ở “Hồ sơ cá nhân”; các thông tin khác, Người dùng liên hệ HTX để sửa;",
            "Tự xóa dữ liệu Zalo của mình ở mục Tài khoản, “Xóa dữ liệu của tôi”: Zalo được gỡ khỏi Tài khoản và Tài khoản được đăng xuất trên mọi điện thoại đã liên kết;",
            "Yêu cầu xóa hẳn Tài khoản, hạn chế hoặc phản đối việc xử lý dữ liệu bằng cách liên hệ HTX theo Mục 12;",
            "Khiếu nại, tố cáo, yêu cầu bồi thường theo quy định của pháp luật.",
          ],
        },
        "Khi Người dùng xóa dữ liệu hoặc xóa Tài khoản, HTX vẫn giữ các chứng từ đã lập như hóa đơn, phiếu cân, chấm công, công nợ trong thời hạn pháp luật buộc lưu.",
        "Người dùng có nghĩa vụ cung cấp thông tin chính xác, tôn trọng Dữ liệu cá nhân của người khác và tự bảo vệ dữ liệu của mình.",
        "Chúng Tôi có thể xác minh danh tính của Người dùng trước khi thực hiện các yêu cầu về dữ liệu, để bảo đảm yêu cầu do chính chủ thể dữ liệu gửi.",
      ],
    },
    {
      title: "Sở Hữu Trí Tuệ",
      clauses: [
        "Tên, logo, hình ảnh, giao diện và nội dung của Mini App thuộc quyền của HTX hoặc bên đã cấp phép cho HTX. Nhãn hiệu Zalo và nền tảng Zalo Mini App thuộc quyền của chủ sở hữu tương ứng.",
        "Người tra cứu được xem và chia sẻ Thông tin truy xuất để tìm hiểu nguồn gốc hàu. Người dùng không được dùng Thông tin truy xuất, hình ảnh của HTX để quảng cáo sản phẩm không do HTX cung cấp.",
        "Người dùng đồng ý cho HTX dùng ảnh và dữ liệu mình tải lên trong khi làm việc cho hoạt động của HTX, gồm việc hiện ảnh bè và ảnh thu hoạch trên trang truy xuất công khai.",
      ],
    },
    {
      title: "Thanh Toán",
      clauses: [
        "Mini App miễn phí. Chúng Tôi không thu phí sử dụng Mini App.",
        "Giá, số lồng, số cân và số tiền trên hóa đơn do HTX và Thương lái thỏa thuận: Thương lái đặt mua theo số lồng, hai bên cùng đồng ý số cân trên phiếu cân trước khi HTX lập hóa đơn.",
        "Thương lái thanh toán hóa đơn còn nợ ở mục “Hóa đơn của tôi”. Mini App mở trang thanh toán của Zalo để Thương lái xác nhận, rồi hiện mã QR chuyển khoản vào tài khoản của HTX ngay trong Mini App. Thương lái chuyển đúng số tiền theo mã QR đang hiện.",
        "Hóa đơn chỉ được ghi nhận là đã thanh toán khi HTX đã nhận được tiền và hệ thống xác nhận khoản tiền đó. Mini App chỉ hiện trạng thái do máy chủ của HTX xác nhận. Khoản trả bằng tiền mặt hoặc chuyển khoản ngoài Mini App được HTX kiểm tra và xác nhận sau.",
        "Thương lái giữ chứng từ chuyển khoản để đối chiếu. Khi có sai lệch, Thương lái liên hệ HTX theo Mục 12. Việc hoàn tiền, nếu có, do HTX thực hiện theo kết quả giải quyết khiếu nại hoặc điều chỉnh đơn.",
      ],
    },
    {
      title: "Lưu Ý Sử Dụng",
      clauses: [
        "Thông tin truy xuất do HTX công bố và chịu trách nhiệm. HTX có thể rút Thông tin truy xuất của một lô hàu; khi đó trang truy xuất chỉ báo lô đã rút thông tin. Nếu mã QR không mở được trang truy xuất của HTX, sản phẩm có thể không do HTX cung cấp; Người dùng vui lòng báo cho HTX.",
        "Khi Thỏa Thuận có thay đổi, Chúng Tôi thông báo trong Mini App ít nhất 07 (bảy) ngày trước khi thay đổi có hiệu lực. Người dùng tiếp tục sử dụng Mini App sau thời điểm đó được hiểu là đồng ý với nội dung đã thay đổi.",
        "Chúng Tôi gửi thông báo về công việc, đơn hàng, thanh toán trong Mini App và có thể gửi qua tin nhắn Zalo. Người dùng chọn loại thông báo gửi qua Zalo ở mục “Tùy chọn thông báo”.",
        "Ảnh bè và ảnh thu hoạch có thể được hiện công khai (Mục 5.4). Khi chụp, Người dùng nên tránh để khuôn mặt người khác hoặc giấy tờ cá nhân lọt vào ảnh.",
        "Mini App cần kết nối mạng để lưu dữ liệu. Khi mất kết nối, Mini App sẽ báo; Người dùng kiểm tra lại dữ liệu đã được lưu trước khi rời màn hình.",
      ],
    },
    {
      title: "Chấm Dứt Thỏa Thuận",
      clauses: [
        "Người dùng có thể ngừng sử dụng Mini App bất kỳ lúc nào, hủy liên kết Zalo hoặc xóa dữ liệu Zalo của mình ở mục Tài khoản.",
        {
          text: "Chúng Tôi có thể khóa Tài khoản hoặc thu hồi quyền sử dụng các chức năng quản lý khi:",
          items: [
            "Người dùng không còn làm việc hoặc không còn giao dịch với HTX;",
            "Người dùng vi phạm Mục 4 của Thỏa Thuận;",
            "Có yêu cầu của cơ quan nhà nước có thẩm quyền;",
            "Người dùng yêu cầu xóa Tài khoản.",
          ],
        },
        "Sau khi Tài khoản bị khóa, Người dùng không dùng được các chức năng quản lý nhưng vẫn tra cứu được nguồn gốc hàu. Công nợ, hóa đơn và các nghĩa vụ chưa hoàn thành giữa Người dùng và HTX vẫn được giải quyết theo thỏa thuận giữa hai bên và quy định của pháp luật.",
      ],
    },
    {
      title: "Thông Tin Liên Hệ, Giải Quyết Yêu Cầu Và Khiếu Nại",
      clauses: [
        {
          text: "Người dùng liên hệ, gửi yêu cầu hoặc khiếu nại cho Chúng Tôi qua các kênh sau:",
          items: [
            "Nhắn tin cho Zalo OA của HTX bằng nút “Nhắn tin cho HTX qua Zalo” ở mục “Thông tin HTX và hỗ trợ”;",
            `Gọi điện: ${info.phone};`,
            `Email: ${info.email};`,
            `Trực tiếp tại: ${info.address}.`,
          ],
        },
        "Thương lái khiếu nại về chất lượng hàu đã mua bằng chức năng “Khiếu nại” trong Mini App, kèm ảnh nếu có.",
        "Yêu cầu, khiếu nại nên ghi rõ họ tên, số điện thoại đã liên kết, nội dung, thời điểm xảy ra và giấy tờ, hình ảnh kèm theo nếu có. Chúng Tôi tiếp nhận trong giờ hành chính các ngày trong tuần, phản hồi và báo kết quả qua kênh Người dùng đã liên hệ hoặc trong Mini App.",
        "Yêu cầu liên quan đến tài khoản Zalo hoặc nền tảng Zalo, Người dùng gửi cho Zalo theo Thỏa thuận sử dụng dịch vụ Zalo.",
      ],
    },
    {
      title: "Xử Lý Vi Phạm",
      clauses: [
        {
          text: "Khi phát hiện vi phạm Thỏa Thuận, tùy mức độ, Chúng Tôi có thể áp dụng một hoặc nhiều biện pháp sau:",
          items: [
            "Nhắc nhở Người dùng;",
            "Điều chỉnh hoặc hủy chứng từ, dữ liệu sai theo quy trình của HTX;",
            "Tạm khóa hoặc thu hồi quyền sử dụng một số chức năng;",
            "Khóa Tài khoản và hủy liên kết Zalo;",
            "Chuyển thông tin đến cơ quan nhà nước có thẩm quyền khi hành vi có dấu hiệu vi phạm pháp luật.",
          ],
        },
        "Người dùng có quyền khiếu nại quyết định xử lý theo cách thức tại Mục 12.",
      ],
    },
    {
      title: "Phạm Vi Trách Nhiệm",
      clauses: [
        "Chúng Tôi nỗ lực duy trì Mini App hoạt động ổn định, an toàn và sửa lỗi sớm nhất khi phát hiện.",
        "Chúng Tôi không chịu trách nhiệm về thiệt hại không do lỗi của Chúng Tôi, như sự cố của Zalo, mạng viễn thông, ngân hàng, cổng thanh toán; Người dùng nhập sai thông tin, chuyển khoản sai tài khoản hoặc sai số tiền so với mã QR trong Mini App; Người dùng để người khác sử dụng điện thoại hoặc tài khoản Zalo của mình.",
        "Chúng Tôi không chịu trách nhiệm khi không thực hiện được nghĩa vụ do sự kiện bất khả kháng, như thiên tai, bão lũ, hỏa hoạn, dịch bệnh, sự cố mạng diện rộng hoặc quyết định của cơ quan nhà nước.",
        "Bên nào có lỗi gây thiệt hại cho bên kia thì bồi thường theo quy định của pháp luật.",
      ],
    },
    {
      title: "Hỗ Trợ Người Dùng Cao Tuổi Và Người Dùng Gặp Khó Khăn",
      clauses: [
        "Người dùng lớn tuổi hoặc gặp khó khăn khi đọc, thao tác trên điện thoại có thể chọn chữ lớn hơn ở mục Tài khoản, “Cỡ chữ”, hoặc gọi điện để HTX hướng dẫn trực tiếp.",
      ],
    },
    {
      title: "Luật Áp Dụng Và Giải Quyết Tranh Chấp",
      clauses: [
        "Thỏa Thuận này được giải thích và điều chỉnh theo quy định của pháp luật nước Cộng hòa xã hội chủ nghĩa Việt Nam.",
        "Tranh chấp liên quan đến việc sử dụng Mini App trước hết được giải quyết bằng thương lượng, hòa giải. Nếu không thương lượng được, một trong hai bên có quyền đưa tranh chấp ra tòa án có thẩm quyền tại Việt Nam.",
      ],
    },
    {
      title: "Các Điều Khoản Chung",
      clauses: [
        "Thỏa Thuận này cùng Chính sách bảo mật là toàn bộ thỏa thuận giữa Người dùng và Chúng Tôi về việc sử dụng Mini App. Hợp đồng mua bán, hợp đồng lao động riêng giữa HTX và Người dùng (nếu có) vẫn giữ nguyên hiệu lực.",
        "Nếu một điều khoản bị cơ quan có thẩm quyền tuyên là vô hiệu, các điều khoản còn lại vẫn có hiệu lực.",
        "Việc Chúng Tôi chưa thực hiện một quyền theo Thỏa Thuận không có nghĩa là Chúng Tôi từ bỏ quyền đó.",
        "Người dùng xem lại Thỏa Thuận bất kỳ lúc nào ở mục Tài khoản, “Điều khoản sử dụng”.",
        `Thỏa Thuận có hiệu lực từ ngày ${UPDATED_AT} cho đến khi chấm dứt theo Mục 11.`,
      ],
    },
  ];
}

/**
 * Điều khoản sử dụng của Mini App (Zalo bắt buộc, CLAUDE.md mục 4): trang riêng ngoài `/account/` để người chưa liên kết tài khoản
 * cũng đọc được. Thông tin liên hệ lấy từ hồ sơ HTX như mục "Thông tin HTX và hỗ trợ"; chưa tải được thì dùng giá trị dự phòng.
 * Bản nháp: HTX cần đọc lại và duyệt nội dung trước khi gửi Zalo duyệt.
 */
export default function TermsPage() {
  const loaded = useLoad(() => publicCooperative(), []);
  const info = cooperativeInfo(loaded.data);

  return (
    <ManagePage title="Điều khoản sử dụng">
      <div className="card policy">
        <h2 className="terms__title">
          Thỏa thuận sử dụng Mini App “{COOPERATIVE.appName}” của {COOPERATIVE.name}
        </h2>
        <p className="terms__updated">Cập nhật lần cuối: {UPDATED_AT}</p>
      </div>

      {sections(info).map((section, i) => (
        <section key={section.title} className="block">
          <h2 className="block__title">
            {i + 1}. {section.title}
          </h2>
          <div className="card policy">
            {section.clauses.map((clause, j) => {
              const no = `${i + 1}.${j + 1}.`;
              if (typeof clause === "string") {
                return (
                  <p key={no}>
                    <b>{no}</b> {clause}
                  </p>
                );
              }
              return (
                <div key={no} className="terms__clause">
                  <p>
                    <b>{no}</b> {clause.text}
                  </p>
                  <ol className="terms__items">
                    {clause.items.map((item, k) => (
                      <li key={item}>
                        ({ROMAN[k]}) {item}
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <p className="screen__note">Chúng Tôi xin trân trọng cảm ơn Người dùng đã sử dụng Mini App “{COOPERATIVE.appName}”.</p>
    </ManagePage>
  );
}

