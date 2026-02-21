'use client';

import { useEffect, useState, use } from 'react';
import { useAuth } from '@/lib/hooks/useAuth';
import { useGroup } from '@/lib/hooks/useGroup';
import { getGroup } from '@/lib/firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { UserPlus, Trash2 } from 'lucide-react';
import type { Group, Role } from '@/lib/types';

export default function GroupManagePage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = use(params);
  const { user } = useAuth();
  const { inviteMember, removeMember, updateRoles, loading, error } = useGroup();
  const [group, setGroup] = useState<Group | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('worker');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);

  const loadGroup = async () => {
    const g = await getGroup(groupId);
    setGroup(g);
    setPageLoading(false);
  };

  useEffect(() => {
    loadGroup();
  }, [groupId]);

  const handleInvite = async () => {
    if (!inviteEmail.trim()) {
      toast.error('이메일을 입력하세요.');
      return;
    }

    const success = await inviteMember(groupId, inviteEmail.trim(), [inviteRole]);
    if (success) {
      toast.success(`${inviteEmail}을(를) ${inviteRole === 'worker' ? '작업자' : '검수자'}로 초대했습니다.`);
      setInviteEmail('');
      setDialogOpen(false);
      loadGroup();
    } else if (error) {
      toast.error(error);
    }
  };

  const handleRemove = async (memberUid: string, memberName: string) => {
    if (!confirm(`${memberName}을(를) 그룹에서 제거하시겠습니까?`)) return;
    const success = await removeMember(groupId, memberUid);
    if (success) {
      toast.success(`${memberName}을(를) 그룹에서 제거했습니다.`);
      loadGroup();
    }
  };

  const handleToggleRole = async (memberUid: string, currentRoles: Role[], toggleRole: Role) => {
    const hasRole = currentRoles.includes(toggleRole);
    let newRoles: Role[];

    if (hasRole) {
      newRoles = currentRoles.filter((r) => r !== toggleRole);
      if (newRoles.length === 0) {
        toast.error('최소 1개의 역할이 필요합니다.');
        return;
      }
    } else {
      newRoles = [...currentRoles, toggleRole];
    }

    const success = await updateRoles(groupId, memberUid, newRoles);
    if (success) {
      toast.success('역할이 변경되었습니다.');
      loadGroup();
    }
  };

  if (pageLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!group) {
    return <p className="text-center text-muted-foreground py-12">그룹을 찾을 수 없습니다.</p>;
  }

  const roleLabel: Record<Role, string> = {
    admin: '관리자',
    reviewer: '검수자',
    worker: '작업자',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">그룹 관리</h1>
          <p className="text-muted-foreground">{group.name}</p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <UserPlus className="h-4 w-4 mr-2" />
              멤버 초대
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>멤버 초대</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>이메일</Label>
                <Input
                  type="email"
                  placeholder="초대할 사용자의 이메일"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>역할</Label>
                <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as Role)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="worker">작업자</SelectItem>
                    <SelectItem value="reviewer">검수자</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleInvite} disabled={loading} className="w-full">
                {loading ? '초대 중...' : '초대하기'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>멤버 목록 ({group.members.length}명)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>이름</TableHead>
                <TableHead>이메일</TableHead>
                <TableHead>역할</TableHead>
                <TableHead className="text-right">관리</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {group.members.map((member) => (
                <TableRow key={member.uid}>
                  <TableCell className="font-medium">{member.displayName}</TableCell>
                  <TableCell>{member.email}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {member.roles.map((role) => (
                        <Badge key={role} variant={role === 'admin' ? 'default' : 'secondary'}>
                          {roleLabel[role]}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {member.uid !== user?.uid && (
                      <div className="flex justify-end gap-1">
                        {!member.roles.includes('reviewer') && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleRole(member.uid, member.roles, 'reviewer')}
                          >
                            +검수자
                          </Button>
                        )}
                        {!member.roles.includes('worker') && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleRole(member.uid, member.roles, 'worker')}
                          >
                            +작업자
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemove(member.uid, member.displayName)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
