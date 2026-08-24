'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { adminService } from '@/services/admin.service';
import { CheckCircle, XCircle, Clock, Search, DollarSign } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import type { Contribution } from '@/types';

export default function AdminContributionsPage() {
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('pending');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [userLookup, setUserLookup] = useState<Record<string, { uniqueId?: string; phone?: string; email?: string; name?: string }>>({});

  useEffect(() => {
    fetchContributions();
  }, [filter, page]);

  const handleSearch = () => {
    setFilter('all');
    if (page !== 1) {
      setPage(1);
    } else {
      fetchContributions('all', 1);
    }
  };

  const fetchContributions = async (requestedFilter = filter, requestedPage = page) => {
    try {
      setLoading(true);
      const [contributionResponse, usersResponse] = await Promise.all([
        adminService.getContributions(requestedPage, 100, requestedFilter, search),
        adminService.getUsers(1, 100),
      ]);

      const allUsers = [...(usersResponse.data || [])];
      const userPages = usersResponse.pagination?.totalPages || 1;
      if (userPages > 1) {
        const remainingPages = await Promise.all(
          Array.from({ length: userPages - 1 }, (_, index) =>
            adminService.getUsers(index + 2, 100)
          )
        );
        remainingPages.forEach((response) => allUsers.push(...(response.data || [])));
      }

      const lookup: Record<string, { uniqueId?: string; phone?: string; email?: string; name?: string }> = {};
      allUsers.forEach((user) => {
        if (user.id) {
          lookup[user.id] = {
            uniqueId: user.uniqueId || (user as any).uniqueID || (user as any).unique_id,
            phone: user.phone,
            email: user.email,
            name: user.name,
          };
        }
      });

      setUserLookup(lookup);
      setContributions(contributionResponse.data);
      if (contributionResponse.pagination) {
        setTotalPages(contributionResponse.pagination.totalPages);
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to fetch contributions');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await adminService.approveContribution(id);
      toast.success('Contribution approved');
      fetchContributions();
    } catch (error: any) {
      toast.error(error.message || 'Failed to approve');
    }
  };

  const handleReject = async (id: string) => {
    try {
      await adminService.rejectContribution(id);
      toast.success('Contribution rejected');
      fetchContributions();
    } catch (error: any) {
      toast.error(error.message || 'Failed to reject');
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case 'approved':
        return <CheckCircle size={16} className="text-green-600" />;
      case 'rejected':
        return <XCircle size={16} className="text-red-600" />;
      case 'pending':
        return <Clock size={16} className="text-yellow-600" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'approved':
        return 'bg-green-100 text-green-700';
      case 'pending':
        return 'bg-yellow-100 text-yellow-700';
      case 'rejected':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getUniqueId = (contrib: Contribution) => {
    const rawUserId = contrib.userId as unknown;
    const userId = typeof rawUserId === 'string'
      ? rawUserId
      : rawUserId && typeof rawUserId === 'object' && 'id' in rawUserId
        ? String(rawUserId.id)
        : rawUserId && typeof rawUserId === 'object' && '_id' in rawUserId
          ? String(rawUserId._id)
          : contrib.user?.id;
    const populatedUniqueId = rawUserId && typeof rawUserId === 'object'
      ? ('uniqueId' in rawUserId ? rawUserId.uniqueId : 'uniqueID' in rawUserId ? rawUserId.uniqueID : undefined)
      : undefined;

    if (populatedUniqueId || contrib.user?.uniqueId) {
      return String(populatedUniqueId || contrib.user?.uniqueId);
    }

    const directUser = userId ? userLookup[userId] : undefined;
    if (directUser?.uniqueId) return directUser.uniqueId;

    const phone = contrib.user?.phone;
    const email = contrib.user?.email?.toLowerCase().trim();
    const name = contrib.user?.name?.toLowerCase().trim();
    const matchedUser = Object.values(userLookup).find((user) =>
      (phone && user.phone && String(user.phone).replace(/\D/g, '') === String(phone).replace(/\D/g, '')) ||
      (email && user.email?.toLowerCase().trim() === email) ||
      (name && user.name?.toLowerCase().trim() === name)
    );

    return matchedUser?.uniqueId || 'N/A';
  };

  const filteredContributions = contributions.filter((c) => {
    if (search) {
      return (
        c.transactionId.toLowerCase().includes(search.toLowerCase()) ||
        c.user?.name.toLowerCase().includes(search.toLowerCase()) ||
        c.user?.email.toLowerCase().includes(search.toLowerCase()) ||
        getUniqueId(c).toLowerCase().includes(search.toLowerCase())
      );
    }
    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px] md:min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Contributions</h1>
          <p className="text-gray-600 mt-1">Manage and approve user contributions</p>
        </div>
      </div>

      {/* Filters */}
      <Card>
  <CardContent className="pt-6">
    <div className="flex flex-col md:flex-row gap-4">
      <div className="flex-1 flex gap-2">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            size={18}
          />

          <input
            type="text"
            placeholder="Search by transaction ID or user..."
            value={search}
            onChange={(e) => {
              const value = e.target.value;
              setSearch(value);
              setFilter(value.trim() ? 'all' : 'pending');
              setPage(1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleSearch();
              }
            }}
            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>

        <Button onClick={handleSearch} variant="outline">
          <Search className="w-4 h-4 mr-2" />
          Search
        </Button>
      </div>

      <div className="flex gap-2">
        {['pending', 'approved', 'rejected', 'all'].map((f) => (
          <Button
            key={f}
            variant={filter === f ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setFilter(f);
              setPage(1);
            }}
            className="capitalize"
          >
            {f}
          </Button>
        ))}
      </div>
    </div>
  </CardContent>
</Card>

      {/* Contributions Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            {filter === 'all' ? 'All' : filter.charAt(0).toUpperCase() + filter.slice(1)} Contributions
            <span className="text-sm font-normal text-gray-500 ml-2">
              ({filteredContributions.length})
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredContributions.length > 0 ? (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Unique ID</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Transaction ID</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredContributions.map((contrib) => (
                      <TableRow key={contrib.id}>
                        <TableCell className="font-mono text-sm font-semibold text-purple-700">
                          {getUniqueId(contrib)}
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{contrib.user?.name || 'N/A'}</p>
                            <p className="text-sm text-gray-500">{contrib.user?.phone || 'N/A'}</p>
                          </div>
                        </TableCell>
                        <TableCell className="font-semibold">₹{contrib.amount}</TableCell>
                        <TableCell className="text-sm">{contrib.transactionId}</TableCell>
                        <TableCell>
                          {format(new Date(contrib.createdAt), 'MMM dd, yyyy')}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getStatusIcon(contrib.status)}
                            <Badge className={getStatusColor(contrib.status)}>
                              {contrib.status}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          {contrib.status === 'pending' && (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleApprove(contrib.id)}
                                className="bg-green-600 hover:bg-green-700"
                              >
                                <CheckCircle size={16} className="mr-1" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleReject(contrib.id)}
                                className="text-red-600 hover:bg-red-50"
                              >
                                <XCircle size={16} className="mr-1" />
                                Reject
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-600">
                    Page {page} of {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8">
              <DollarSign size={48} className="mx-auto text-gray-400 mb-2" />
              <p className="text-gray-500">No contributions found</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
