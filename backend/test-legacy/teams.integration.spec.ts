import { TeamsService } from '../src/church/teams/teams.service';
import { makeUser, prisma, resetDb } from './helpers';

describe('TeamsService — 마지막 팀장 보호 (DB 통합)', () => {
  let teams: TeamsService;

  beforeAll(() => {
    teams = new TeamsService(prisma);
  });
  beforeEach(async () => {
    await resetDb();
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('마지막 팀장 해제 시도 → CONFLICT', async () => {
    const leader = await makeUser();
    const team = await teams.create({ name: '워십팀', leader_user_id: leader.id });
    await expect(
      teams.updateMember(team.id, leader.id, { is_leader: false }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('공동 팀장 지정 후에는 원래 팀장 해제 가능', async () => {
    const leader = await makeUser();
    const member = await makeUser();
    const team = await teams.create({ name: '워십팀', leader_user_id: leader.id });
    await teams.addMember(team.id, { user_id: member.id });
    await teams.updateMember(team.id, member.id, { is_leader: true }); // 공동 팀장

    const demoted = await teams.updateMember(team.id, leader.id, { is_leader: false });
    expect(demoted.is_leader).toBe(false);
  });

  it('팀원 재합류: is_active 복원', async () => {
    const leader = await makeUser();
    const member = await makeUser();
    const team = await teams.create({ name: '워십팀', leader_user_id: leader.id });
    await teams.addMember(team.id, { user_id: member.id });
    await teams.removeMember(team.id, member.id);
    const rejoined = await teams.addMember(team.id, { user_id: member.id });
    expect(rejoined.is_active).toBe(true);
    // 중복 행이 아니라 같은 행 복원
    const count = await prisma.teamMember.count({ where: { team_id: team.id, user_id: member.id } });
    expect(count).toBe(1);
  });
});
