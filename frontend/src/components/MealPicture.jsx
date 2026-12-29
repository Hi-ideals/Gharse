import { useQuery } from '@tanstack/react-query';
import { homeQuery } from '../api/queries.js';
import { LeafMeal } from './LeafMeal.jsx';

/**
 * The admin's banner photo in its own shape, nothing cut off. The shadow follows the picture's
 * outline, so a cut-out photo with a see-through background floats without a box around it.
 */
export const BannerPhoto = ({ src, className = '', ...props }) => (
  <img src={src} alt="" className={`h-auto rounded-3xl object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.35)] ${className}`} {...props} />
);

/** Wisps of steam rising from hot food. Purely for looks. */
export const Steam = () => <span className="steam" aria-hidden="true"><span /><span /><span /></span>;

/**
 * The banner photo chosen by the admin, or the drawing when there is none.
 * A `null` class leaves that one out, so the two can sit in different places.
 * With `steam`, the food steams; the class then places the wrapper around it.
 */
export function MealPicture({ photoClass, drawingClass, steam = false }) {
  const { data, isPending } = useQuery(homeQuery());
  // Nothing for a moment is better than a drawing that jumps to a photo.
  if (isPending) return null;
  const isPhoto = Boolean(data?.heroImage);
  const className = isPhoto ? photoClass : drawingClass;
  if (className === null) return null;
  const picture = isPhoto
    ? <BannerPhoto src={data.heroImage.url} className={steam ? 'block w-full' : className} />
    : <LeafMeal className={steam ? 'block w-full' : className} />;
  if (!steam) return picture;
  // An absolute wrapper already holds the steam in place; any other needs to be relative.
  return (
    <div className={`${className.includes('absolute') ? '' : 'relative'} ${className}`}>
      {picture}
      <Steam />
    </div>
  );
}
