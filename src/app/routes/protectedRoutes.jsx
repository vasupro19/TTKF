/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense } from 'react'
import { Navigate } from 'react-router-dom'

import AuthGuard from '@app/guards/AuthGuard'
import ClientGuard from '@app/guards/ClientGuard'
import UrlAccessGuard from '@app/guards/UrlPermissionGuard'
// eslint-disable-next-line import/no-cycle
import AppLayout from '@app/layouts/AppLayout'
import Loader from '@/core/components/extended/Loader'

const UserProfilePage = lazy(() => import('@views/pages/userprofilePage'))
const AdminDashboard = lazy(() => import('@views/dashboard/admin/Home'))
const ComponentsView = lazy(() => import('@views/pages/ComponentView'))
const MasterUserForm = lazy(() => import('@views/forms/user/MasterUserForm'))
const MasterClient = lazy(() => import('@views/masters/client'))
const Prospects = lazy(() => import('@views/tables/prospects'))
const MasterClientForm = lazy(() => import('@views/masters/client/create'))
const MasterAccount = lazy(() => import('@views/masters/account'))
const MasterAccountForm = lazy(() => import('@views/masters/account/create'))
const MasterLocationForm = lazy(() => import('@/app/views/masters/campaign/create'))
const MasterLocation = lazy(() => import('@/app/views/masters/campaign'))

const AccountsTable = lazy(() => import('@views/tables/accounts/AccountsTable'))
const PinCodeMasterTable = lazy(() => import('@/app/views/masters/pincode/PinCodeMasterTable'))
const CountryMasterTable = lazy(() => import('@/app/views/masters/country/CountryMasterTable'))
const StateMasterTable = lazy(() => import('@/app/views/masters/state/StateMasterTable'))
const CityMasterTable = lazy(() => import('@/app/views/masters/city/CityMasterTable'))
const CreateRoleManagement = lazy(() => import('@views/setup/role/create'))
const ViewRoleManagement = lazy(() => import('@views/setup/role'))
const ViewGoodsReceiptNote = lazy(() => import('@views/pages/goodsReceiptNote/ViewGoodsReceiptNote'))
const CreateGoodsReceiptNote = lazy(() => import('@views/pages/goodsReceiptNote/createGoodsReceiptNote'))
const InboundGoodsReceiptNoteDetails = lazy(() => import('@views/pages/goodsReceiptNote/view'))
const MasterCustomerForm = lazy(() => import('@views/masters/customer/create'))
const MasterCustomer = lazy(() => import('@views/masters/customer'))
const ViewMasterCustomer = lazy(() => import('@views/masters/customer/view'))
const MasterVendor = lazy(() => import('@views/masters/vendor'))
const MasterVendorForm = lazy(() => import('@views/masters/vendor/create'))
const ViewMasterVendor = lazy(() => import('@views/masters/vendor/view'))
const SetupUserForm = lazy(() => import('@views/setup/user/create'))
const SetupUserTable = lazy(() => import('@views/setup/user'))
const MasterBinsTable = lazy(() => import('@views/masters/bins'))
const MapBinStorageLocation = lazy(() => import('@/app/views/masters/bins/mapBinStorageLoc/index'))
const MasterPalletsTable = lazy(() => import('@views/masters/pallets'))
const MapPalletStorageLocation = lazy(() => import('@/app/views/masters/pallets/mapPalletStorageLoc/index'))
const MasterZonesTable = lazy(() => import('@views/masters/zones'))
const MasterLocationCodesTable = lazy(() => import('@views/masters/locationCode'))
const MasterItemCategoryMappingTable = lazy(() => import('@views/masters/itemCategoryMapping'))
const MasterBucketConfigTable = lazy(() => import('@views/masters/bucketConfig'))
const MasterSerialTable = lazy(() => import('@views/masters/serial'))
const MasterSerialImportMappingForm = lazy(() => import('@views/masters/serialImportMapping'))
const UserPermissions = lazy(() => import('@views/setup/user/permissions'))
const ManageAdminTable = lazy(() => import('@views/adminDec/admin'))
const AddAdmin = lazy(() => import('@views/adminDec/admin/create'))
const UserLogs = lazy(() => import('@views/adminDec/userLogs'))
const MasterDefinePropertiesTable = lazy(() => import('@views/masters/defineProperties'))
const MasterDefineCatalogueFormat = lazy(() => import('@views/masters/formatCatalogue'))
const MasterCatalogueTable = lazy(() => import('@views/masters/catalogue'))
const MasterCatalogueForm = lazy(() => import('@views/masters/catalogue/create'))
const GateEntryTable = lazy(() => import('@views/inbound/gateEntry'))
const GateEntryForm = lazy(() => import('@views/inbound/gateEntry/create'))
const ViewGateEntryForm = lazy(() => import('@views/inbound/gateEntry/view'))
const MapBoxIds = lazy(() => import('@views/inbound/gateEntry/mapBoxIds'))
const PurchaseOrderTable = lazy(() => import('@views/inbound/purchaseOrder'))
const PurchaseOrderForm = lazy(() => import('@views/inbound/purchaseOrder/create'))
const ASNTable = lazy(() => import('@views/inbound/advancedShippingNotes'))
const ASNForm = lazy(() => import('@views/inbound/advancedShippingNotes/create'))
const InboundPutAwayTable = lazy(() => import('@views/inbound/putAway'))
const InboundPutAwayDetails = lazy(() => import('@views/inbound/putAway/view'))
const InboundPutAwayCreate = lazy(() => import('@views/inbound/putAway/create'))
const PutAwayConfig = lazy(() => import('@views/inbound/putAway/PutAwayConfig'))
const InboundPutAwayMngJobs = lazy(() => import('@/app/views/inbound/putAway/manageJobs'))
const InboundPutAwayMngJobsCreate = lazy(() => import('@/app/views/inbound/putAway/manageJobs/create'))
const InboundPutAwayMngJobsView = lazy(() => import('@/app/views/inbound/putAway/manageJobs/view'))
const InboundPutAwayAssignedJobs = lazy(() => import('@/app/views/inbound/putAway/manageJobs/viewAssignedJobs'))
const ViewPickList = lazy(() => import('@views/outbound/pick'))
const CreatePickList = lazy(() => import('@views/outbound/pick/create'))
const ViewDetailsPickList = lazy(() => import('@views/outbound/pick/view'))

const PickSetup = lazy(() => import('@views/outbound/pick/setup'))
const Picking = lazy(() => import('@views/outbound/pick/picking'))
const ManageWaves = lazy(() => import('@/app/views/outbound/pick/setup/manageWaves'))
const ManageWavesCreate = lazy(() => import('@/app/views/outbound/pick/setup/createWaves'))
const PendencyTable = lazy(() => import('@/app/views/outbound/pick/pendency'))
const ZonesList = lazy(() => import('@/app/views/outbound/pick/picking/ZonesList'))
const ScanItems = lazy(() => import('@/app/views/outbound/pick/picking/ScanItems'))

const UploadDownloadManagement = lazy(() => import('@views/tables/uploadDownloadManagement'))
const ViewOutboundOrders = lazy(() => import('@views/outbound/orders'))
const CreateOutboundOrder = lazy(() => import('@views/outbound/orders/create'))
const OutboundOrderDetails = lazy(() => import('@views/outbound/orders/view'))
const ArchivedOrdersTable = lazy(() => import('@views/outbound/orders/archivedOrders'))

const ViewOutboundPack = lazy(() => import('@views/outbound/pack'))
const ViewB2BDetailsPack = lazy(() => import('@/app/views/outbound/pack/b2b/view'))
const ViewB2CDetailsPack = lazy(() => import('@/app/views/outbound/pack/b2c/view'))
const B2CPacking = lazy(() => import('@views/outbound/pack/b2c'))
const B2BPacking = lazy(() => import('@views/outbound/pack/b2b'))
const PackSetup = lazy(() => import('@views/outbound/pack/setup'))
const PackPendency = lazy(() => import('@views/outbound/pack/packPendency'))

const ViewOutboundSorting = lazy(() => import('@views/outbound/sorting'))
const SortingProcess = lazy(() => import('@views/outbound/sorting/sort'))
const PigeonholePicking = lazy(() => import('@views/outbound/sorting/pigeonholePicking'))

const FullInventoryView = lazy(() => import('@views/inventory/view/fullInventory'))
const StorageWiseInventory = lazy(() => import('@views/inventory/view/storageWiseInventory'))
const UIDwiseInventory = lazy(() => import('@views/inventory/view/uIDwiseInventory'))
const UserMenuAccess = lazy(() => import('@/app/views/forms/role/NewPermission'))
const UserMenuAccessClient = lazy(() => import('@/app/views/forms/role/NewClientUserPermission'))
const MasterCampaignTable = lazy(() => import('@/app/views/masters/campaign'))
const CampaignsForm = lazy(() => import('@views/masters/campaign/create'))
const MasterDestinationTable = lazy(() => import('@/app/views/masters/destinations'))
const DestinationForm = lazy(() => import('@views/masters/destinations/create'))
const MasterItenaryTable = lazy(() => import('@/app/views/masters/itenary'))
const ItenaryClientsForm = lazy(() => import('@views/masters/itenary/create'))
const MasterPackagesTable = lazy(() => import('@/app/views/masters/packages'))
const PackagesClientForm = lazy(() => import('@views/masters/packages/create'))
const PackageCreationWizard = lazy(() => import('@views/forms/packages/PackageCreationWizard'))
const PackageItenary = lazy(() => import('@views/forms/packageItenary'))
const PackageItenaryView = lazy(() => import('@views/forms/packageItenary/actitvityPackage'))

// ---- lead channels: email inboxes and Facebook pages ----
const EmailLeads = lazy(() => import('@views/integrations/EmailLeads'))
const FacebookLeads = lazy(() => import('@views/integrations/FacebookLeads'))
const PartnerHotels = lazy(() => import('@views/integrations/PartnerHotels'))

const SupplierForm = lazy(() => import('@/app/views/masters/supplier/create'))
const MasterSupplierTable = lazy(() => import('@/app/views/masters/supplier'))
const AgentForm = lazy(() => import('@/app/views/masters/agent/create'))
const MasterAgentTable = lazy(() => import('@app/views/masters/agent'))
const MasterLeadsTable = lazy(() => import('@app/views/masters/leads'))
const LeadsForm = lazy(() => import('@/app/views/masters/leads/create'))

const GuestForm = lazy(() => import('@views/forms/guestDetailsForm'))
const FinalPackageTable = lazy(() => import('@views/masters/finalPackage'))
const BookingWorkspace = lazy(() => import('@views/bookings/BookingWorkspace'))
const ServiceLedgerTable = lazy(() => import('@views/masters/transactions'))
const InvoicesTable = lazy(() => import('@views/masters/invoices'))
const IncentivesPage = lazy(() => import('@views/masters/incentives'))
const GstSettingsPage = lazy(() => import('@views/masters/gst'))
const CompanyPage = lazy(() => import('@views/masters/company'))
const RatesPage = lazy(() => import('@views/masters/rates'))
const VehiclesPage = lazy(() => import('@views/masters/vehicles'))
const MailTemplatesPage = lazy(() => import('@views/masters/mailTemplates'))

// const SetupUserTable = lazy(() => import('@/app/views/tables/user'))
const JobCandidates = lazy(() => import('@views/masters/JobCandidates/JobCandidates'))

const protectedRoutes = {
    path: '/',
    element: (
        <AuthGuard>
            <ClientGuard>
                <UrlAccessGuard>
                    <AppLayout />
                </UrlAccessGuard>
            </ClientGuard>
        </AuthGuard>
    ),
    children: [
        // {
        //     path: '/',
        //     element: (
        //         <Suspense fallback={<Loader />}>
        //             <AdminDashboard />
        //         </Suspense>
        //     )
        // },
        {
            path: '/dashboard',
            element: (
                <Suspense fallback={<Loader />}>
                    <AdminDashboard />
                </Suspense>
            )
        },
        {
            path: '/select-client-location',
            element: <Navigate to='/dashboard' replace />
        },
        {
            path: '/master/client',
            element: (
                <Suspense fallback={<Loader />}>
                    <MasterClient />
                </Suspense>
            )
        },
        {
            // ? the super admin's sales list of agencies (TTKB Controllers/prospect.controller.js)
            path: '/master/prospects',
            element: (
                <Suspense fallback={<Loader />}>
                    <Prospects />
                </Suspense>
            )
        },
        {
            path: '/master/client/create',
            element: (
                <Suspense fallback={<Loader />}>
                    <MasterClientForm />
                </Suspense>
            )
        },
        {
            path: '/master/client/edit/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <MasterClientForm />
                </Suspense>
            )
        },
        {
            path: '/master/client/permissions/:id/:email',
            element: (
                <Suspense fallback={<Loader />}>
                    <UserMenuAccess />
                </Suspense>
            )
        },
        {
            path: '/master/client/permissions/user/:id/:email',
            element: (
                <Suspense fallback={<Loader />}>
                    <UserMenuAccessClient />
                </Suspense>
            )
        },
        {
            path: '/master/user',
            element: (
                <Suspense fallback={<Loader />}>
                    <SetupUserTable />
                </Suspense>
            )
        },
        {
            path: '/userManagement/user/create',
            element: (
                <Suspense fallback={<Loader />}>
                    <SetupUserForm />
                </Suspense>
            )
        },
        {
            path: '/master/user/edit/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <SetupUserForm />
                </Suspense>
            )
        },
        {
            path: '/userManagement/role',
            element: (
                <Suspense fallback={<Loader />}>
                    <ViewRoleManagement />
                </Suspense>
            )
        },
        {
            path: '/userManagement/role/create',
            element: (
                <Suspense fallback={<Loader />}>
                    <CreateRoleManagement />
                </Suspense>
            )
        },
        {
            path: '/userManagement/role/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <CreateRoleManagement />
                </Suspense>
            )
        },
        {
            path: '/master/campaigns',
            element: (
                <Suspense fallback={<Loader />}>
                    <MasterCampaignTable />
                </Suspense>
            )
        },
        {
            path: '/master/campaigns/add',
            element: (
                <Suspense fallback={<Loader />}>
                    <CampaignsForm />
                </Suspense>
            )
        },
        {
            path: '/master/campaigns/edit/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <CampaignsForm />
                </Suspense>
            )
        },
        {
            path: '/master/destinations/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <MasterDestinationTable />
                </Suspense>
            )
        },
        {
            path: '/master/destinations/add',
            element: (
                <Suspense fallback={<Loader />}>
                    <DestinationForm />
                </Suspense>
            )
        },
        {
            path: '/master/destinations/edit/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <DestinationForm />
                </Suspense>
            )
        },
        {
            path: '/master/itenary/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <MasterItenaryTable />
                </Suspense>
            )
        },
        {
            path: '/master/itenary/add',
            element: (
                <Suspense fallback={<Loader />}>
                    <ItenaryClientsForm />
                </Suspense>
            )
        },
        {
            path: '/master/itenary/edit/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <ItenaryClientsForm />
                </Suspense>
            )
        },
        {
            path: '/master/packages/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <MasterPackagesTable />
                </Suspense>
            )
        },
        {
            path: '/master/supplier',
            element: (
                <Suspense fallback={<Loader />}>
                    <MasterSupplierTable />
                </Suspense>
            )
        },
        {
            path: '/master/packages/add',
            element: (
                <Suspense fallback={<Loader />}>
                    <PackagesClientForm />
                </Suspense>
            )
        },
        {
            path: '/master/packages/wizard',
            element: (
                <Suspense fallback={<Loader />}>
                    <PackageCreationWizard />
                </Suspense>
            )
        },
        {
            path: '/master/packages/edit/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <PackagesClientForm />
                </Suspense>
            )
        },
        {
            path: '/master/supplier/add',
            element: (
                <Suspense fallback={<Loader />}>
                    <SupplierForm />
                </Suspense>
            )
        },
        {
            path: '/package/activities/:campaignId/:packageId',
            element: (
                <Suspense fallback={<Loader />}>
                    <PackageItenary />
                </Suspense>
            )
        },
        {
            path: '/package/activities/:packageId',
            element: (
                <Suspense fallback={<Loader />}>
                    <PackageItenaryView />
                </Suspense>
            )
        },
        {
            path: '/master/supplier/edit/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <SupplierForm />
                </Suspense>
            )
        },
        {
            path: '/integration/gmail',
            element: (
                <Suspense fallback={<Loader />}>
                    <EmailLeads />
                </Suspense>
            )
        },
        {
            path: '/integration/facebook',
            element: (
                <Suspense fallback={<Loader />}>
                    <FacebookLeads />
                </Suspense>
            )
        },
        {
            path: '/integration/yhm',
            element: (
                <Suspense fallback={<Loader />}>
                    <PartnerHotels />
                </Suspense>
            )
        },
        {
            path: '/master/agent',
            element: (
                <Suspense fallback={<Loader />}>
                    <MasterAgentTable />
                </Suspense>
            )
        },
        {
            path: '/master/agent/add',
            element: (
                <Suspense fallback={<Loader />}>
                    <AgentForm />
                </Suspense>
            )
        },
        {
            path: '/master/agent/edit/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <AgentForm />
                </Suspense>
            )
        },
        {
            path: '/process/leads',
            element: (
                <Suspense fallback={<Loader />}>
                    <MasterLeadsTable />
                </Suspense>
            )
        },
        {
            path: '/process/leads/add',
            element: (
                <Suspense fallback={<Loader />}>
                    <LeadsForm />
                </Suspense>
            )
        },
        {
            path: '/process/leads/edit/:id',
            element: (
                <Suspense fallback={<Loader />}>
                    <LeadsForm />
                </Suspense>
            )
        },
        {
            path: '/process/guest/add/:leadId',
            element: (
                <Suspense fallback={<Loader />}>
                    <GuestForm />
                </Suspense>
            )
        },
        {
            path: '/process/packages',
            element: (
                <Suspense fallback={<Loader />}>
                    <FinalPackageTable />
                </Suspense>
            )
        },
        {
            path: '/process/packages/:leadId',
            element: (
                <Suspense fallback={<Loader />}>
                    <BookingWorkspace />
                </Suspense>
            )
        },
        {
            path: '/process/transactions',
            element: (
                <Suspense fallback={<Loader />}>
                    <ServiceLedgerTable />
                </Suspense>
            )
        },
        {
            path: '/process/candidates',
            element: (
                <Suspense fallback={<Loader />}>
                    <JobCandidates />
                </Suspense>
            )
        },
        {
            path: '/process/invoices',
            element: (
                <Suspense fallback={<Loader />}>
                    <InvoicesTable />
                </Suspense>
            )
        },
        {
            path: '/process/incentives',
            element: (
                <Suspense fallback={<Loader />}>
                    <IncentivesPage />
                </Suspense>
            )
        },
        {
            path: '/master/company',
            element: (
                <Suspense fallback={<Loader />}>
                    <CompanyPage />
                </Suspense>
            )
        },
        {
            path: '/master/gst',
            element: (
                <Suspense fallback={<Loader />}>
                    <GstSettingsPage />
                </Suspense>
            )
        },
        {
            path: '/master/rates',
            element: (
                <Suspense fallback={<Loader />}>
                    <RatesPage />
                </Suspense>
            )
        },
        {
            path: '/master/vehicles',
            element: (
                <Suspense fallback={<Loader />}>
                    <VehiclesPage />
                </Suspense>
            )
        },
        {
            path: '/master/mail-templates',
            element: (
                <Suspense fallback={<Loader />}>
                    <MailTemplatesPage />
                </Suspense>
            )
        }
    ]
}

export default protectedRoutes
