/**
 * ============================================================================
 *  PINK DREAM — CẤU HÌNH NỘI DUNG LÁ THƯ, CHÂN DUNG & ÂM NHẠC
 *  Bạn có thể tự do chỉnh sửa toàn bộ lời nhắn, ảnh chân dung hoặc đường dẫn
 *  nhạc nền ngay tại file này mà không làm ảnh hưởng hiệu ứng hay bố cục.
 * ============================================================================
 */

export interface StoryCaption {
  id: string;
  /** Thời điểm bắt đầu hiện câu chữ (tính bằng giây kể từ khi câu chuyện chạy) */
  startSec: number;
  /** Thời điểm câu chữ dịu dần biến mất */
  endSec: number;
  /** Dòng chính (font serif thanh lịch) */
  primary: string;
  /** Dòng phụ nhỏ hơn (có thể để trống) */
  secondary?: string;
}

export interface LetterConfig {
  /** Dòng chữ nghệ thuật được vẽ ra từ các hạt sáng trên bầu trời */
  skyGreeting: string;
  /** Tên hiển thị mềm mại phía trên ảnh chân dung */
  portraitLabel: string;
  /** Đường dẫn ảnh chân dung thật (dễ dàng thay thế sau này) */
  portraitSrc: string;
  /** Mật khẩu mở hộp quà hồng chứa ảnh chân dung */
  portraitGiftPassword: string;
  /** Đường dẫn file nhạc nền chính (từ đầu mở web đến khi đọc xong thư) */
  musicSrc: string;
  /** Đường dẫn file nhạc nền đầu tiên khi bấm vào trang trí cây thông */
  studioMusicSrc: string;
  /** Danh sách phát nhạc nền khi trang trí cây thông (phát lần lượt, không xóa bài cũ) */
  studioMusicPlaylist: string[];
  /** Lời mời nhỏ xuất hiện khi thế giới cổ tích đã hoàn thiện */
  worldInvitation: string;
  /** Lời thì thầm bên dưới phong thư trước khi mở */
  envelopeWhisper: string;
  /** Gợi ý chạm mở phong thư */
  envelopeActionHint: string;
  /** Nhãn nhỏ trên đầu tờ giấy thư */
  letterKicker: string;
  /** Lời chào mở đầu lá thư */
  greeting: string;
  /** Các đoạn nội dung chính của lá thư */
  paragraphs: string[];
  /** Câu nhấn đặc biệt cuối thư (hiển thị đậm, giàu cảm xúc) */
  highlightLine: string;
  /** Lời kết cuối thư */
  closing: string;
  /** Chữ ký viết tay cuối thư (để trống nếu không cần thêm chữ ký) */
  signature: string;
  /** Nút quay lại ngắm khung cảnh cổ tích */
  returnLabel: string;
  /** Lời chào tạm biệt chính ở phân cảnh kết thúc sau khi đọc thư */
  farewellPrimary: string;
  /** Dòng nhắn dịu dàng phụ ở phân cảnh kết thúc */
  farewellSecondary: string;
  /** Nhãn nút phát lại ở phân cảnh kết thúc */
  replayAgainLabel: string;
  /** Các câu kể chuyện xuất hiện theo nhịp ánh sáng (để trống để đốm sáng bay tự nhiên) */
  storyCaptions: StoryCaption[];
}

export const LETTER_CONFIG: LetterConfig = {
  skyGreeting: 'Merry Christmas',

  portraitLabel: 'trangg',
  portraitSrc: '/assets/aistudio/image_7dcd718e.png',
  portraitGiftPassword: '522011',
  musicSrc: '/assets/aistudio/__u_3e42f55d.mp3',
  studioMusicSrc: '/assets/aistudio/nh_c_c_y_th_ng_4d2a11f3.mp3',
  studioMusicPlaylist: [
    '/assets/aistudio/nh_c_c_y_th_ng_4d2a11f3.mp3',
    '/assets/aistudio/snaptik.vn_7463442890061024533_7b6ca148.mp3',
  ],

  worldInvitation: 'Mở lá thư nhỏ',
  envelopeWhisper: 'Có những điều nhỏ bé, mình muốn giữ riêng để gửi cậu...',
  envelopeActionHint: 'Chạm nhẹ để mở lá thư',

  letterKicker: 'Gửi riêng cho cậu',
  greeting: 'Chào Tranggg',
  paragraphs: [
    'Thật ra, tớ đã nghĩ một lúc lâu không biết nên bắt đầu từ đâu...',
    'Chỉ là, giữa không khí Giáng sinh thế này, tớ muốn dành cho cậu một vài lời thật dịu dàng...',
    'Cậu biết không, đôi khi điều kỳ diệu chẳng phải là tuyết rơi, quà được mở hay điều ước thành hiện thực. Mà là giữa một thế giới rộng lớn đến thế, vẫn có những người khiến ta cảm thấy thật may mắn vì đã gặp được.',
    'Nếu Giáng sinh có thể gói ghém một món quà, tớ mong món quà ấy sẽ là thật nhiều bình yên dành cho cậu. Mong cậu nhận được yêu thương thật nhiều, được trân trọng cả trong những điều nhỏ bé nhất, và luôn có lý do để mỉm cười. Trời trở lạnh rồi, nhớ mặc ấm nhaa.',
    'Và này, đừng quên nhé...',
  ],
  highlightLine: 'Cậu cũng là một món quà rất xinh đẹp mà thế giới này may mắn có được.',
  closing: 'Merry Christmas, someone special. ♡',
  signature: '',
  returnLabel: 'Quay lại ngắm thế giới nhỏ',
  farewellPrimary: 'Cảm ơn cậu đã ghé qua thế giới nhỏ này.',
  farewellSecondary: 'Chúc cậu luôn giữ được những điều dịu dàng trong tim.',
  replayAgainLabel: '↻ Quay lại lần nữa',

  // Không hiển thị các dòng mô tả khi đốm sáng đang bay và vẽ thế giới
  storyCaptions: [],
};
