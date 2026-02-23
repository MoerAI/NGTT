'use client';

import { useEffect, useState, use } from 'react';
import { useAuth } from '@/lib/hooks/useAuth';
import { useGroup } from '@/lib/hooks/useGroup';
import { subscribeToGroup } from '@/lib/firebase/firestore';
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

  useEffect(() => {
    const unsubscribe = subscribeToGroup(groupId, (g) => {
      setGroup(g);
      setPageLoading(false);
    });
    return () => unsubscribe();
  }, [groupId]);

  const handleInvite = async () => {
    if (!inviteEmail.trim()) {
      toast.error('Please enter an email.');
      return;
    }

    const success = await inviteMember(groupId, inviteEmail.trim(), [inviteRole]);
    if (success) {
      toast.success(`Invited ${inviteEmail} as ${inviteRole === 'worker' ? 'Worker' : 'Reviewer'}.`);
      setInviteEmail('');
      setDialogOpen(false);
    } else if (error) {
      toast.error(error);
    }
  };

  const handleRemove = async (memberUid: string, memberName: string) => {
    if (!confirm(`Remove ${memberName} from the group?`)) return;
    const success = await removeMember(groupId, memberUid);
    if (success) {
      toast.success(`Removed ${memberName} from the group.`);
    }
  };

  const handleToggleRole = async (memberUid: string, currentRoles: Role[], toggleRole: Role) => {
    const hasRole = currentRoles.includes(toggleRole);
    let newRoles: Role[];

    if (hasRole) {
      newRoles = currentRoles.filter((r) => r !== toggleRole);
      if (newRoles.length === 0) {
        toast.error('At least one role is required.');
        return;
      }
    } else {
      newRoles = [...currentRoles, toggleRole];
    }

    const success = await updateRoles(groupId, memberUid, newRoles);
    if (success) {
      toast.success('Roles updated.');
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
    return <p className="text-center text-muted-foreground py-12">Group not found.</p>;
  }

  const roleLabel: Record<Role, string> = {
    admin: 'Admin',
    reviewer: 'Reviewer',
    worker: 'Worker',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Group</h1>
          <p className="text-muted-foreground">{group.name}</p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <UserPlus className="h-4 w-4 mr-2" />
              Invite Member
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite Member</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  placeholder="Email of user to invite"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as Role)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="worker">Worker</SelectItem>
                    <SelectItem value="reviewer">Reviewer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleInvite} disabled={loading} className="w-full">
                {loading ? 'Inviting...' : 'Invite'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Members ({group.members.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Actions</TableHead>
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
                            +Reviewer
                          </Button>
                        )}
                        {!member.roles.includes('worker') && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleRole(member.uid, member.roles, 'worker')}
                          >
                            +Worker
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
