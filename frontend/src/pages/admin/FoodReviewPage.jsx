import { useQuery } from '@tanstack/react-query';
import { Check, Star, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { approveFood, foodReviewQuery, rejectFood } from '../../api/admin.js';
import { useRefreshMine } from '../../api/mine.js';
import { homeQuery } from '../../api/queries.js';
import { ReasonForm, toPaise } from '../../components/admin.jsx';
import { Sheet } from '../../components/Sheet.jsx';
import { showToast } from '../../components/toast.jsx';
import { Button, Card, Field, FoodMark, FormError, LoadError, Pill, Skeleton } from '../../components/ui.jsx';
import { useForm } from '../../hooks/useForm.js';
import { useSheet } from '../../hooks/useSheet.js';
import { useTitle } from '../../hooks/useTitle.js';
import { Page } from '../../layouts/Page.jsx';
import { formatDayTime, formatMoment, formatPrice } from '../../utils/format.js';

const FOOD_TYPES = { VEG: 'Veg', NON_VEG: 'Non-veg' };

/**
 * The admin checks a seller's food before customers see it: new food, or changes to approved
 * food. The admin can correct it, choose the photos, then approve it or send it back.
 */
export function FoodReviewPage() {
  useTitle('Check food');
  const { id } = useParams();
  const { data: food, error, isPending, refetch } = useQuery(foodReviewQuery(id));
  return (
    <Page title="Check food" fallback="/admin/food?status=WAITING" width="max-w-4xl">
      {isPending && <Skeleton className="h-120 rounded-3xl" />}
      {error && !food && <LoadError error={error} retry={refetch} />}
      {/* A new version from the seller starts the form again, so nothing stale is approved. */}
      {food && <Review key={food.submittedAt ?? food.id} food={food} />}
    </Page>
  );
}

function Review({ food }) {
  const navigate = useNavigate();
  const refresh = useRefreshMine();
  const sheet = useSheet('send-back');
  const { data: home } = useQuery(homeQuery());
  const categories = home?.categories ?? [];
  const isNew = food.approval !== 'APPROVED';
  const canSendBack = food.isWaiting || food.approval === 'PENDING';
  // The photos to keep, cover first. At the start: the seller's photos, as the seller ordered them.
  const [kept, setKept] = useState(() => food.photos.filter((photo) => photo.state !== 'REMOVING').map((photo) => photo.id));

  const done = async (message) => {
    await refresh();
    showToast(message);
    navigate('/admin/food?status=WAITING', { replace: true, viewTransition: true });
  };
  /** The seller changed the food while the admin looked: show the new version instead. */
  const onStale = async (problem) => {
    if (problem?.code !== 'FOOD_CHANGED') throw problem;
    await refresh();
    showToast('The seller just changed this food. Here is the new version.');
  };

  const form = useForm({
    title: food.title,
    description: food.description,
    foodType: food.foodType,
    categoryId: food.categoryId ?? '',
    rupees: String(food.pricePaise / 100),
  }, async (values) => {
    const wanted = {
      title: values.title.trim(),
      description: values.description.trim(),
      foodType: values.foodType,
      categoryId: values.categoryId || null,
      pricePaise: toPaise(values.rupees),
    };
    // Only the admin's corrections are sent; the rest stays as the seller wrote it.
    const edits = Object.fromEntries(Object.entries(wanted).filter(([field, value]) => value !== (food[field] ?? null)));
    try {
      await approveFood(food.id, { ...edits, imageIds: kept, submittedAt: food.submittedAt });
    } catch (problem) {
      await onStale(problem);
      return;
    }
    await done(isNew ? 'Approved ✅ Customers can see it now.' : 'Saved ✅ Customers see this version now.');
  });
  const { values, set } = form;

  const sendBack = async (reason) => {
    try {
      await rejectFood(food.id, { reason, submittedAt: food.submittedAt });
    } catch (problem) {
      sheet.close();
      await onStale(problem);
      return;
    }
    sheet.close();
    await done('Sent back to the seller ✏️');
  };

  const toggle = (photoId) => setKept((all) => (all.includes(photoId) ? all.filter((one) => one !== photoId) : [...all, photoId]));
  const makeCover = (photoId) => setKept((all) => [photoId, ...all.filter((one) => one !== photoId)]);

  return (
    <div className="flex flex-col gap-5">
      <Card className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl">{food.seller.kitchenName}</h2>
          <StatePill food={food} />
        </div>
        <p className="text-muted">
          {food.seller.name} · {food.seller.phone} · {food.seller.city}
        </p>
        <p className="text-muted">
          {food.quantityTotal} portions · delivery {formatDayTime(food.deliveryDate, food.deliveryTime)}
          {food.ordered > 0 && ` · ${food.ordered} already ordered`}
        </p>
        {food.submittedAt && <p className="text-sm text-muted">Sent in {formatMoment(food.submittedAt)}</p>}
        {food.reviewNote && (
          <p className="rounded-2xl bg-clay-50 px-4 py-3 text-clay-700">You sent it back: {food.reviewNote}</p>
        )}
      </Card>

      {food.approvedVersion && food.changes && <WhatChanged food={food} categories={categories} />}

      <Card className="flex flex-col gap-3">
        <div>
          <h2 className="text-2xl">Photos</h2>
          <p className="text-muted">Tap a photo to keep it or leave it out. The star makes it the cover.</p>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {food.photos.map((photo) => {
            const place = kept.indexOf(photo.id);
            const isKept = place !== -1;
            return (
              <li key={photo.id} className="relative">
                <button type="button" onClick={() => toggle(photo.id)} aria-pressed={isKept}
                  className={`tap block w-full overflow-hidden rounded-2xl border-4 ${isKept ? 'border-leaf-600' : 'border-transparent opacity-45'}`}>
                  <img src={photo.thumbUrl} alt={`Photo ${place + 1}`} className="aspect-square w-full object-cover" />
                  <span className="absolute left-2 top-2 grid size-8 place-items-center rounded-full bg-white/90 shadow" aria-hidden="true">
                    {isKept ? <Check className="size-5 text-leaf-700" /> : <X className="size-5 text-clay-600" />}
                  </span>
                </button>
                <span className="absolute bottom-2 left-2 flex flex-wrap gap-1">
                  {place === 0 && <Pill tone="done">Cover</Pill>}
                  {photo.state === 'ADDED' && <Pill>New</Pill>}
                  {photo.state === 'REMOVING' && <Pill tone="urgent">Seller removed</Pill>}
                </span>
                {isKept && place !== 0 && (
                  <button type="button" onClick={() => makeCover(photo.id)} aria-label="Make this the cover"
                    className="tap absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-white/90 shadow">
                    <Star className="size-5 text-gold-500" aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {!kept.length && <FormError>Keep at least one photo.</FormError>}
      </Card>

      <form {...form.formProps} className="flex flex-col gap-5">
        <Card className="flex flex-col gap-4">
          <div>
            <h2 className="text-2xl">{isNew ? 'The food' : 'The new version'}</h2>
            <p className="text-muted">Correct anything that is wrong. The seller is told if you changed something.</p>
          </div>
          <Field label="Name" maxLength={100} {...form.field('title')} />
          <Field label="Details" multiline maxLength={2000} {...form.field('description')} />
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="mb-1.5 font-semibold">Veg or non-veg</p>
              <div className="flex gap-2" role="radiogroup" aria-label="Veg or non-veg">
                {Object.entries(FOOD_TYPES).map(([type, label]) => (
                  <button key={type} type="button" role="radio" aria-checked={values.foodType === type}
                    disabled={food.ordered > 0 && type !== food.foodType}
                    onClick={() => set('foodType', type)}
                    className={`tap flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border-2 font-semibold disabled:opacity-40 ${values.foodType === type ? 'border-wood-800 bg-wood-50' : 'border-line bg-white'}`}>
                    <FoodMark type={type} /> {label}
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="mb-1.5 block font-semibold">Category</span>
              <select value={values.categoryId} onChange={(event) => set('categoryId', event.target.value)}
                className="block min-h-12 w-full rounded-2xl border-2 border-line bg-white px-3 text-lg">
                <option value="">No category</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.emoji} {category.name}</option>)}
              </select>
            </label>
            <Field label="Price for one (₹)" inputMode="decimal" {...form.field('rupees')} error={form.error('pricePaise')}
              onChange={(event) => set('rupees', event.target.value.replace(/[^\d.]/g, ''), 'pricePaise')} />
          </div>
        </Card>

        <FormError>{form.message}</FormError>
        <div className="flex flex-col gap-2 rounded-3xl bg-white p-3 shadow-card md:flex-row-reverse">
          <Button type="submit" busy={form.busy} disabled={!kept.length} className="min-h-14 text-xl md:flex-1">
            <Check className="size-6" aria-hidden="true" /> {isNew ? 'Approve' : food.changes ? 'Approve changes' : 'Save corrections'}
          </Button>
          {canSendBack && (
            <Button variant="outline" disabled={form.busy} onClick={sheet.open} className="min-h-14 text-xl md:flex-1">
              Ask for changes
            </Button>
          )}
        </div>
      </form>

      <Sheet isOpen={sheet.isOpen} onClose={sheet.close} title="What should the seller change?">
        {sheet.isOpen && (
          <ReasonForm label="Message to the seller" submitLabel="Send back to the seller"
            hint={isNew ? 'Customers will not see the food until you approve it.' : 'Customers keep seeing the approved version.'}
            onSubmit={sendBack} />
        )}
      </Sheet>
    </div>
  );
}

function StatePill({ food }) {
  if (food.status === 'REMOVED') return <Pill tone="urgent">Removed</Pill>;
  if (food.isWaiting) return <Pill>{food.approval === 'APPROVED' ? '⏳ Changes to check' : '⏳ New food to check'}</Pill>;
  if (food.approval === 'REJECTED' || food.changes === 'REJECTED') return <Pill tone="urgent">Sent back</Pill>;
  if (food.approval === 'PENDING') return <Pill tone="closed">Not sent in yet</Pill>;
  return <Pill tone="done">Approved</Pill>;
}

/** For approved food: what customers see now, next to what the seller wants. */
function WhatChanged({ food, categories }) {
  const before = food.approvedVersion;
  const category = (id) => {
    const found = categories.find((one) => one.id === id);
    return found ? `${found.emoji} ${found.name}` : 'No category';
  };
  const rows = [
    ['Name', before.title, food.title],
    ['Details', before.description, food.description],
    ['Veg or non-veg', FOOD_TYPES[before.foodType], FOOD_TYPES[food.foodType]],
    ['Category', category(before.categoryId), category(food.categoryId)],
    ['Price', formatPrice(before.pricePaise), formatPrice(food.pricePaise)],
  ];
  const changed = rows.filter(([, was, now]) => was !== now);
  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="text-2xl">What the seller changed</h2>
        <p className="text-muted">Customers see the left side until you approve.</p>
      </div>
      {changed.length ? (
        <dl className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {changed.map(([label, was, now]) => (
            <div key={label} className="grid gap-1 p-3 sm:grid-cols-[9rem_1fr_1fr] sm:gap-3">
              <dt className="font-semibold">{label}</dt>
              <dd className="text-muted line-through decoration-clay-500/60">{was}</dd>
              <dd className="font-semibold text-leaf-700">{now}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="rounded-2xl bg-wood-50 px-4 py-3">Only the photos changed.</p>
      )}
    </Card>
  );
}
