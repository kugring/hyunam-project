// 각 테스트 프로세스에서 .env.test를 로드해 process.env에 주입.
import { config } from 'dotenv';
config({ path: '.env.test' });
