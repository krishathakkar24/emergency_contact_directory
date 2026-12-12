/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Listing,
  Category,
  Region,
  UserProfile,
  EmergencyCategory,
  Submission,
} from './types';
import {
  fetchCategories,
  fetchRegions,
  fetchListings,
  fetchSubmissions,
  getCurrentUser,
  signOutUser,
} from './lib/supabase';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { StatusBanner } from './components/StatusBanner';
import { StatsSnapshot } from './components/StatsSnapshot';
import { HeroSearch } from './components/HeroSearch';
import { CategoryList } from './components/CategoryList';
import { ContactCard } from './components/ContactCard';
import { ContactDetailView } from './components/ContactDetailView';
import { AboutSection } from './components/AboutSection';
import { Footer } from './components/Footer';
import { ReportModal } from './components/ReportModal';
import { SubmitResourceModal } from './components/SubmitResourceModal';
import { AdminModal } from './components/AdminModal';
import { AuthModal } from './components/AuthModal';
import { SubmitResourceView } from './components/SubmitResourceView';
import { MySubmissionsView } from './components/MySubmissionsView';
import { AdminReviewView } from './components/AdminReviewView';
import { LiveLocationModal } from './components/LiveLocationModal';
import { useLiveLocation } from './hooks/useLiveLocation';
import { useTranslation } from './translations';

export type TabType =
  | 'home'
  | 'emergency-directory'
  | 'submit-resource'
  | 'my-submissions'
  | 'admin-review'
  | 'about';

export default function App() {
  const { t, getRegionLabel, getCategoryLabel } = useTranslation();

  // Navigation & Page state
  const [currentTab, setCurrentTab] = useState<TabType>('home');

  // Directory Data
  const [listings, setListings] = useState<Listing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  // Filtering & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<string>('Mumbai');
  const [activeCategory, setActiveCategory] = useState<EmergencyCategory | null>(null);

  // Selected Listing for preview & details
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);

  // User & Auth
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  // Modals
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [reportListing, setReportListing] = useState<Listing | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLiveLocationOpen, setIsLiveLocationOpen] = useState(false);

  // Live Location Tracking (session-only, browser Geolocation API)
  const liveLocation = useLiveLocation();

  // Loading & Connectivity
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [userNotification, setUserNotification] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Monitor online / offline status
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Keyboard shortcut listener (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Initial Data Fetch
  const loadData = async () => {
    setIsLoading(true);
    try {
      const [cats, regs, list, subs, user] = await Promise.all([
        fetchCategories(),
        fetchRegions(),
        fetchListings(),
        fetchSubmissions(),
        getCurrentUser(),
      ]);

      setCategories(cats);
      setRegions(regs);
      setListings(list);
      setSubmissions(subs);
      setCurrentUser(user);

      // Pre-select first Mumbai listing for interactive preview
      if (list.length > 0) {
        const mumbaiFirst = list.find(
          (l) => l.region_name?.toLowerCase() === 'mumbai'
        );
        setSelectedListing(mumbaiFirst || list[0]);
      }
    } catch {
      setUserNotification('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Refresh listings (e.g. after approval or submission)
  const refreshListings = async () => {
    try {
      const [list, subs] = await Promise.all([
        fetchListings(),
        fetchSubmissions(),
      ]);
      setListings(list);
      setSubmissions(subs);
    } catch {
      // Quiet failover
    }
  };

  // Filtered Listings logic - supports combined Region + Category + Search filtering
  const filteredListings = useMemo(() => {
    return listings.filter((item) => {
      // 1. Region filter
      if (selectedRegion && selectedRegion !== 'All' && selectedRegion.toLowerCase() !== 'all regions') {
        const itemRegion = (item.region_name || '').trim().toLowerCase();
        const activeReg = selectedRegion.trim().toLowerCase();
        if (itemRegion !== activeReg) {
          return false;
        }
      }

      // 2. Category filter (supports exact name and UI labels like Govt Help and NGO Aid)
      if (activeCategory) {
        const itemCat = (item.category_name || '').trim().toLowerCase();
        const activeCat = activeCategory.trim().toLowerCase();
        const matchesCategory =
          itemCat === activeCat ||
          (activeCat.includes('govt') && (itemCat.includes('government') || itemCat.includes('govt'))) ||
          (activeCat.includes('ngo') && itemCat.includes('ngo'));
        if (!matchesCategory) {
          return false;
        }
      }

      // 3. Search query matching (Resource name, Category, Region, Address, Description, Toll/Phone, Keywords & Synonyms)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();

        // Combined searchable text corpus for the listing
        const itemText = [
          item.name,
          item.category_name,
          item.region_name,
          item.address,
          item.description,
          item.phone,
          item.toll_free,
          item.operating_hours,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        // 3a. Direct substring or full phrase match
        if (itemText.includes(q)) {
          return true;
        }

        // 3b. Multi-word query: check if all individual words are present
        const queryWords = q.split(/\s+/).filter(Boolean);
        if (queryWords.length > 1 && queryWords.every((word) => itemText.includes(word))) {
          return true;
        }

        // 3c. Domain-specific emergency keyword & synonym matching
        let matchesSynonym = false;

        // Ambulance: 108, 102, ambulance, casualty ambulance, medical transport
        if (q.includes('ambul') || q === '108' || q === '102') {
          matchesSynonym =
            item.category_name === 'Medical' ||
            itemText.includes('ambulance') ||
            (item.toll_free || '').includes('108') ||
            (item.toll_free || '').includes('102');
        }
        // Fire: 101, fire brigade, fire tender, fire rescue, TNFRS, AFES
        else if (q.includes('fire') || q === '101' || q.includes('brigade')) {
          matchesSynonym =
            (item.toll_free || '').includes('101') ||
            itemText.includes('fire') ||
            itemText.includes('brigade') ||
            (item.category_name === 'Rescue' && (itemText.includes('fire') || itemText.includes('tender') || itemText.includes('rescue')));
        }
        // Police: 100, 112, police control room, commissioner, law enforcement
        else if (q.includes('police') || q === '100' || q.includes('patrol')) {
          matchesSynonym =
            itemText.includes('police') ||
            (item.toll_free || '').includes('100') ||
            (item.toll_free || '').includes('112') ||
            (item.category_name === 'Government Helpline' && itemText.includes('control'));
        }
        // Hospital / Hospital beds: hospital, beds, doctor, casualty, icu, trauma
        else if (
          q.includes('hosp') ||
          q.includes('hospital bed') ||
          (q.includes('bed') && !q.includes('night') && !q.includes('shelter')) ||
          q.includes('doctor') ||
          q.includes('icu') ||
          q.includes('casualty') ||
          q.includes('trauma')
        ) {
          matchesSynonym =
            item.category_name === 'Medical' ||
            itemText.includes('hospital') ||
            itemText.includes('bed') ||
            itemText.includes('trauma');
        }
        // Shelter / Night shelters: shelter, night shelter, haven, refugee, camp, beds
        else if (
          q.includes('shelt') ||
          q.includes('night') ||
          q.includes('haven') ||
          q.includes('transit') ||
          q.includes('refuge') ||
          q.includes('camp')
        ) {
          matchesSynonym =
            item.category_name === 'Shelter' ||
            itemText.includes('shelter') ||
            itemText.includes('haven');
        }
        // Water Rescue: water rescue, swift water, boat, ndrf, sdrf, flood, drown, cyclone SAR
        else if (
          q.includes('water rescue') ||
          q.includes('swift water') ||
          q.includes('boat') ||
          q.includes('ndrf') ||
          q.includes('sdrf') ||
          q.includes('drown') ||
          q.includes('sar') ||
          q.includes('flood rescue') ||
          (q.includes('rescue') && !q.includes('fire'))
        ) {
          matchesSynonym =
            item.category_name === 'Rescue' ||
            itemText.includes('water rescue') ||
            itemText.includes('boat') ||
            itemText.includes('ndrf') ||
            itemText.includes('sdrf');
        }
        // Ration points / Food & Water: ration, grocery, food, meal, kitchen, potable water, relief bags
        else if (
          q.includes('ration') ||
          q.includes('grocery') ||
          q.includes('food') ||
          q.includes('meal') ||
          q.includes('kitchen') ||
          q.includes('potable') ||
          (q.includes('water') && !q.includes('rescue'))
        ) {
          matchesSynonym =
            item.category_name === 'Food & Water' ||
            itemText.includes('ration') ||
            itemText.includes('kitchen') ||
            itemText.includes('meal') ||
            itemText.includes('water');
        }
        // Blood bank: blood, donor, transfusion
        else if (q.includes('blood')) {
          matchesSynonym =
            itemText.includes('blood') ||
            item.category_name === 'Medical';
        }
        // Disaster relief: disaster, relief, mitigation, SDRF, NDRF, flood, storm
        else if (
          q.includes('disaster') ||
          q.includes('relief') ||
          q.includes('crisis') ||
          q.includes('flood') ||
          q.includes('cyclone')
        ) {
          matchesSynonym =
            itemText.includes('disaster') ||
            itemText.includes('relief') ||
            item.category_name === 'Rescue' ||
            item.category_name === 'Government Helpline' ||
            item.category_name === 'NGO' ||
            item.category_name === 'Shelter';
        }
        // Emergency: emergency, sos, 112, 108, 101, 100
        else if (q.includes('emerg') || q.includes('sos') || q === '112') {
          matchesSynonym =
            itemText.includes('emergency') ||
            (item.toll_free || '').includes('112') ||
            item.category_name === 'Medical' ||
            item.category_name === 'Rescue' ||
            item.category_name === 'Government Helpline';
        }
        // Medical: medical, clinic, hospital, healthcare
        else if (
          q.includes('medic') ||
          q.includes('health') ||
          q.includes('clinic')
        ) {
          matchesSynonym =
            item.category_name === 'Medical' ||
            itemText.includes('medical') ||
            itemText.includes('trauma');
        }

        if (!matchesSynonym) {
          return false;
        }
      }

      return true;
    });
  }, [listings, selectedRegion, activeCategory, searchQuery]);

  // Synchronize selectedListing with filteredListings so the interactive preview card
  // matches the active region and category filter instead of staying stuck on a different city
  useEffect(() => {
    setSelectedListing((prev) => {
      if (filteredListings.length === 0) {
        return null;
      }
      // If previous selection still exists in the active filtered results, maintain it
      if (prev && filteredListings.some((item) => item.id === prev.id)) {
        return prev;
      }
      // Otherwise, select the first matching listing in current filter
      return filteredListings[0];
    });
  }, [filteredListings]);

  // Handlers
  const handleSelectRegion = (regionName: string) => {
    setSelectedRegion(regionName);
  };

  const handleSelectCategory = (category: EmergencyCategory | 'all') => {
    if (category === 'all' || activeCategory === category) {
      setActiveCategory(null);
    } else {
      setActiveCategory(category);
    }
    // Scroll down to listings
    const contactsSec = document.getElementById('contactsContainer');
    if (contactsSec) {
      contactsSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSearchSubmit = (queryToSearch?: string) => {
    const q = typeof queryToSearch === 'string' ? queryToSearch.trim() : searchQuery.trim();
    setSearchQuery(q);
    setIsSearching(true);
    setTimeout(() => {
      setIsSearching(false);
      const contactsSec = document.getElementById('contactsContainer');
      if (contactsSec) {
        contactsSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
  };

  const handleQuickFilter = (keyword: string) => {
    setSearchQuery(keyword);
    setIsSearching(true);
    setTimeout(() => {
      setIsSearching(false);
      const contactsSec = document.getElementById('contactsContainer');
      if (contactsSec) {
        contactsSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
  };

  const handleFocusSearch = () => {
    setCurrentTab('home');
    setTimeout(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const handleViewDetails = (listing: Listing) => {
    setSelectedListing(listing);
    const detailsSec = document.getElementById('contactDetailsSection');
    if (detailsSec) {
      detailsSec.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setCurrentUser(null);
    await refreshListings();
    setUserNotification(t.notifications.signedOutToast);
    setTimeout(() => setUserNotification(null), 3000);
  };

  const pendingSubmissionsCount = submissions.filter(
    (s) => s.status === 'pending'
  ).length;

  return (
    <div className="bg-background font-body-md text-on-surface antialiased min-h-screen">
      {/* Navigation Drawer */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        currentTab={currentTab}
        onSelectTab={(tab) => {
          setCurrentTab(tab as any);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        currentUser={currentUser}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onSignOut={handleSignOut}
        onOpenSubmit={() => setIsSubmitModalOpen(true)}
        onOpenAdmin={() => setIsAdminModalOpen(true)}
        pendingSubmissionsCount={pendingSubmissionsCount}
      />

      {/* Main Content Area (uses full available screen width by default) */}
      <div className="flex flex-col min-h-screen">
        {/* Sticky Header */}
        <Header
          currentTab={currentTab}
          onSelectTab={(tab) => {
            setCurrentTab(tab as any);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          currentUser={currentUser}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onFocusSearch={handleFocusSearch}
          onOpenSubmit={() => setIsSubmitModalOpen(true)}
          onOpenAdmin={() => setIsAdminModalOpen(true)}
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onOpenLiveLocation={() => setIsLiveLocationOpen(true)}
          isTrackingLocation={liveLocation.isTracking}
          pendingSubmissionsCount={pendingSubmissionsCount}
        />

        {/* Offline Banner */}
        {isOffline && (
          <div className="w-full bg-error text-on-error py-2 px-4 text-center font-body-sm text-xs font-semibold flex items-center justify-center gap-2">
            <span className="material-symbols-outlined text-[18px]">wifi_off</span>
            <span>{t.header.offlineNotice}</span>
          </div>
        )}

        {/* Notification Toast */}
        {userNotification && (
          <div className="w-full bg-primary text-on-primary py-2 px-4 text-center font-body-sm text-xs font-semibold flex items-center justify-center gap-2 animate-fadeIn">
            <span>{userNotification}</span>
            <button
              onClick={() => setUserNotification(null)}
              className="text-on-primary/80 hover:text-on-primary ml-2 font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {/* Main Workspace */}
        <main className="w-full flex-1 p-space-md lg:p-margin bg-background">
          <div className="flex flex-col w-full max-w-6xl mx-auto">
            {/* System Status Banner */}
            <StatusBanner />

            {/* View 1: Home Screen */}
            {currentTab === 'home' && (
              <>
                {/* Hero Search */}
                <HeroSearch
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  selectedRegion={selectedRegion}
                  onSelectRegion={handleSelectRegion}
                  regions={regions}
                  onQuickFilter={handleQuickFilter}
                  searchInputRef={searchInputRef}
                  onSubmitSearch={handleSearchSubmit}
                  isSearching={isSearching}
                />

                {/* Incident Operations Snapshot */}
                <StatsSnapshot />

                {/* Emergency Services (Categories) */}
                <CategoryList
                  activeCategory={activeCategory}
                  onSelectCategory={handleSelectCategory}
                />

                {/* Emergency Contacts Section */}
                <section className="w-full mb-space-xl" id="contactsContainer">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-space-md gap-space-xs">
                    <div>
                      <h2 className="font-headline-lg text-headline-lg text-on-surface font-bold">
                        {t.contacts.sectionTitle}
                      </h2>
                      <p className="font-body-md text-body-md text-on-surface-variant">
                        {t.contacts.immediateContacts}{' '}
                        <span className="font-semibold text-on-surface">
                          {selectedRegion === 'All' ? t.contacts.allMonitoredRegions : getRegionLabel(selectedRegion)}
                        </span>
                        {activeCategory && (
                          <span>
                            {' '}
                            • {t.contacts.categoryLabel}{' '}
                            <span className="font-semibold text-primary">{getCategoryLabel(activeCategory)}</span>
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-space-xs">
                      <span className="inline-block w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                      <span className="font-label-code text-label-code text-primary font-bold">
                        {t.contacts.liveRouting}
                      </span>
                    </div>
                  </div>

                  {/* Active Search & Filter Banner */}
                  {searchQuery.trim() && (
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-space-md bg-surface-container-low px-space-sm py-2 rounded-xl border border-outline-variant/30">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="material-symbols-outlined text-primary text-[18px]">
                          search
                        </span>
                        <span className="font-body-sm text-body-sm text-on-surface">
                          {t.contacts.resultsFor}{' '}
                          <span className="font-bold text-on-surface bg-surface-container px-2 py-0.5 rounded">
                            "{searchQuery.trim()}"
                          </span>
                          {selectedRegion !== 'All' && (
                            <span>
                              {' '}
                              {t.contacts.inRegion}{' '}
                              <span className="font-semibold text-primary">{getRegionLabel(selectedRegion)}</span>
                            </span>
                          )}
                          :
                        </span>
                        <span className="font-label-badge text-label-badge text-on-surface-variant font-bold">
                          {filteredListings.length}{' '}
                          {filteredListings.length === 1 ? t.contacts.serviceFound : t.contacts.servicesFound}
                        </span>
                      </div>
                      <button
                        onClick={() => setSearchQuery('')}
                        className="text-xs text-primary hover:text-primary-container font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>{t.hero.clearSearch}</span>
                        <span className="text-sm">✕</span>
                      </button>
                    </div>
                  )}

                  {/* Listings Grid or Loading / Empty States */}
                  {isLoading || isSearching ? (
                    <div className="text-center py-16 bg-surface-container-lowest rounded-2xl border border-outline-variant/30">
                      <div className="inline-block w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mb-3"></div>
                      <p className="font-body-md text-on-surface-variant font-medium">
                        {t.contacts.searchingServices}
                      </p>
                    </div>
                  ) : filteredListings.length === 0 ? (
                    <div className="text-center py-14 px-4 bg-surface-container-lowest rounded-2xl border border-outline-variant/30">
                      <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-surface-container flex items-center justify-center text-outline">
                        <span className="material-symbols-outlined text-[28px]">search_off</span>
                      </div>
                      <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface mb-1">
                        {searchQuery
                          ? `${t.contacts.noServicesFoundMatching} "${searchQuery}"`
                          : `${t.contacts.noServicesFoundInRegion} ${selectedRegion === 'All' ? t.regions.all : getRegionLabel(selectedRegion)}`}
                      </h3>
                      <p className="font-body-sm text-on-surface-variant max-w-md mx-auto mb-4">
                        {searchQuery
                          ? t.contacts.trySearchingSuggestion
                              .replace('{query}', `"${searchQuery}"`)
                              .replace('{region}', selectedRegion === 'All' ? t.regions.all : getRegionLabel(selectedRegion))
                          : t.contacts.noActiveCentersInRegion
                              .replace('{region}', selectedRegion === 'All' ? t.regions.all : getRegionLabel(selectedRegion))}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
                        <button
                          onClick={() => handleQuickFilter('Ambulance')}
                          className="px-3 py-1 rounded-lg bg-surface-container text-xs text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                        >
                          {t.contacts.tryAmbulance}
                        </button>
                        <button
                          onClick={() => handleQuickFilter('Fire')}
                          className="px-3 py-1 rounded-lg bg-surface-container text-xs text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                        >
                          {t.contacts.tryFire}
                        </button>
                        <button
                          onClick={() => handleQuickFilter('Hospital')}
                          className="px-3 py-1 rounded-lg bg-surface-container text-xs text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                        >
                          {t.contacts.tryHospital}
                        </button>
                        <button
                          onClick={() => handleQuickFilter('Police')}
                          className="px-3 py-1 rounded-lg bg-surface-container text-xs text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                        >
                          {t.contacts.tryPolice}
                        </button>
                        <button
                          onClick={() => handleQuickFilter('Shelter')}
                          className="px-3 py-1 rounded-lg bg-surface-container text-xs text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                        >
                          {t.contacts.tryShelter}
                        </button>
                      </div>
                      <button
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedRegion('All');
                          setActiveCategory(null);
                        }}
                        className="px-4 py-2 rounded-xl bg-primary text-on-primary font-action-button text-xs font-semibold hover:bg-primary-container transition-colors cursor-pointer"
                      >
                        {t.contacts.resetAllFilters}
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
                      {filteredListings.map((listing) => (
                        <ContactCard
                          key={listing.id}
                          listing={listing}
                          onViewDetails={handleViewDetails}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* Interactive Detail View Section */}
                <ContactDetailView
                  listing={selectedListing}
                  onOpenReport={(item) => setReportListing(item)}
                />

                {/* About ResQ Section */}
                <AboutSection />
              </>
            )}

            {/* View 2: Full Emergency Directory Tab */}
            {currentTab === 'emergency-directory' && (
              <div className="flex flex-col gap-space-lg">
                <div className="bg-surface-container-lowest p-space-md sm:p-space-lg rounded-2xl border border-outline-variant/30 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-outline-variant/20 mb-4">
                    <div>
                      <h1 className="font-headline-lg text-headline-lg font-bold text-on-surface">
                        {t.directoryView.title}
                      </h1>
                      <p className="font-body-sm text-body-sm text-on-surface-variant">
                        {t.directoryView.subtitle}
                      </p>
                    </div>
                    <button
                      onClick={() => setCurrentTab('submit-resource')}
                      className="px-4 py-2 rounded-xl bg-primary text-on-primary font-action-button text-xs font-semibold hover:bg-primary-container transition-colors flex items-center gap-1 self-start sm:self-auto cursor-pointer shadow-xs"
                    >
                      <span className="material-symbols-outlined text-[18px]">add</span>
                      <span>{t.directoryView.submitResource}</span>
                    </button>
                  </div>

                  {/* Filter Toolbar */}
                  <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between mb-4">
                    <div className="relative flex-1">
                      <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]">
                        search
                      </span>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t.directoryView.searchPlaceholder}
                        className="w-full h-10 pl-9 pr-3 rounded-lg border border-outline-variant/30 bg-surface text-body-sm text-on-surface focus:outline-none focus:border-primary text-xs"
                      />
                    </div>

                    <div className="flex gap-2 flex-wrap items-center">
                      <select
                        value={selectedRegion}
                        onChange={(e) => setSelectedRegion(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-outline-variant/30 bg-surface text-xs font-medium text-on-surface focus:outline-none focus:border-primary"
                      >
                        <option value="All">{t.regions.all}</option>
                        {regions.map((r) => (
                          <option key={r.id} value={r.name}>
                            {getRegionLabel(r.name)}
                          </option>
                        ))}
                      </select>

                      <select
                        value={activeCategory || 'all'}
                        onChange={(e) =>
                          setActiveCategory(
                            e.target.value === 'all'
                              ? null
                              : (e.target.value as EmergencyCategory)
                          )
                        }
                        className="h-10 px-3 rounded-lg border border-outline-variant/30 bg-surface text-xs font-medium text-on-surface focus:outline-none focus:border-primary"
                      >
                        <option value="all">{t.directoryView.allCategories}</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.name}>
                            {getCategoryLabel(c.name)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Listings */}
                  {filteredListings.length === 0 ? (
                    <div className="text-center py-12 text-on-surface-variant">
                      <p className="font-semibold mb-1">{t.directoryView.noServicesFound}</p>
                      <p className="text-xs text-outline">
                        {t.directoryView.tryClearingFilters}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
                      {filteredListings.map((listing) => (
                        <ContactCard
                          key={listing.id}
                          listing={listing}
                          onViewDetails={handleViewDetails}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Selected Detail View on Directory page */}
                <ContactDetailView
                  listing={selectedListing}
                  onOpenReport={(item) => setReportListing(item)}
                />
              </div>
            )}

            {/* View 3: Submit Resource Tab */}
            {currentTab === 'submit-resource' && (
              <SubmitResourceView
                currentUser={currentUser}
                regions={regions}
                onOpenAuth={() => setIsAuthModalOpen(true)}
                onSuccess={() => {
                  refreshListings();
                  setUserNotification(t.notifications.resourceSubmitted);
                  setTimeout(() => setUserNotification(null), 4000);
                }}
                onViewMySubmissions={() => setCurrentTab('my-submissions')}
              />
            )}

            {/* View 4: Contributor My Submissions Tab */}
            {currentTab === 'my-submissions' && (
              <MySubmissionsView
                currentUser={currentUser}
                submissions={submissions}
                onOpenSubmit={() => setCurrentTab('submit-resource')}
                onOpenAuth={() => setIsAuthModalOpen(true)}
              />
            )}

            {/* View 5: Admin Review Tab */}
            {currentTab === 'admin-review' && (
              <AdminReviewView
                currentUser={currentUser}
                submissions={submissions}
                onRefresh={refreshListings}
                onOpenAuth={() => setIsAuthModalOpen(true)}
              />
            )}

            {/* View 6: About Screen */}
            {currentTab === 'about' && (
              <div className="flex flex-col gap-space-lg">
                <AboutSection />

                {/* Additional Mission & El Niño Information */}
                <div className="bg-surface-container-lowest p-space-md sm:p-space-lg rounded-2xl border border-outline-variant/30 shadow-xs">
                  <h3 className="font-headline-md text-headline-md font-bold text-on-surface mb-2">
                    {t.aboutPage.sectionHeading}
                  </h3>
                  <p className="font-body-md text-body-md text-on-surface-variant mb-4">
                    {t.aboutPage.sectionBody}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="p-4 rounded-xl bg-surface border border-outline-variant/20">
                      <div className="flex items-center gap-2 mb-1 text-primary font-bold">
                        <span className="material-symbols-outlined text-[20px]">security</span>
                        <span>{t.aboutPage.card1Title}</span>
                      </div>
                      <p className="font-body-sm text-xs text-on-surface-variant">
                        {t.aboutPage.card1Desc}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-surface border border-outline-variant/20">
                      <div className="flex items-center gap-2 mb-1 text-secondary font-bold">
                        <span className="material-symbols-outlined text-[20px]">groups</span>
                        <span>{t.aboutPage.card2Title}</span>
                      </div>
                      <p className="font-body-sm text-xs text-on-surface-variant">
                        {t.aboutPage.card2Desc}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Footer */}
            <Footer onSelectTab={(tab) => setCurrentTab(tab as any)} />
          </div>
        </main>
      </div>

      {/* Modals */}
      {/* 1. Report Incorrect Information Modal */}
      {reportListing && (
        <ReportModal
          listing={reportListing}
          onClose={() => setReportListing(null)}
        />
      )}

      {/* 2. Submit Emergency Resource Modal */}
      {isSubmitModalOpen && (
        <SubmitResourceModal
          currentUser={currentUser}
          regions={regions}
          onClose={() => setIsSubmitModalOpen(false)}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onSuccess={() => {
            refreshListings();
            setUserNotification(t.notifications.resourceSubmitted);
            setTimeout(() => setUserNotification(null), 4000);
          }}
          onViewMySubmissions={() => {
            setIsSubmitModalOpen(false);
            setCurrentTab('my-submissions');
          }}
        />
      )}

      {/* 3. Admin Submissions Review Modal */}
      {isAdminModalOpen && (
        <AdminModal
          onClose={() => setIsAdminModalOpen(false)}
          onListingApproved={() => {
            refreshListings();
            setUserNotification(t.notifications.listingApprovedToast);
            setTimeout(() => setUserNotification(null), 4000);
          }}
        />
      )}

      {/* 4. Authentication Modal */}
      {isAuthModalOpen && (
        <AuthModal
          currentUser={currentUser}
          onClose={() => setIsAuthModalOpen(false)}
          onAuthSuccess={async (user) => {
            setCurrentUser(user);
            await refreshListings();
            setUserNotification(`${t.authModal.welcomeToast} ${user.email} (${user.role})`);
            setTimeout(() => setUserNotification(null), 3000);
          }}
          onSignOut={handleSignOut}
        />
      )}

      {/* 5. Live Location & Nearby Emergency Services Modal */}
      <LiveLocationModal
        isOpen={isLiveLocationOpen}
        onClose={() => {
          liveLocation.stopTracking();
          setIsLiveLocationOpen(false);
        }}
        listings={listings}
        status={liveLocation.status}
        errorType={liveLocation.errorType}
        errorDetail={liveLocation.errorDetail}
        updateWarning={liveLocation.updateWarning}
        position={liveLocation.position}
        lastUpdatedAt={liveLocation.lastUpdatedAt}
        onStartTracking={liveLocation.startTracking}
        onStopTracking={liveLocation.stopTracking}
        onClearLocation={liveLocation.clearLocationSession}
        onSelectListing={(item) => {
          liveLocation.stopTracking();
          setIsLiveLocationOpen(false);
          setCurrentTab('home');
          if (item.region_name) {
            setSelectedRegion(item.region_name);
          }
          setTimeout(() => {
            handleViewDetails(item);
          }, 80);
        }}
      />
    </div>
  );
}
