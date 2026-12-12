import { useParams } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { ErrorState } from '../../components/ErrorState'
import { Skeleton } from '../../components/Skeleton'
import { EventForm } from './EventForm'
import { useEvent } from './useAdminEvents'

export function CreateEventPage() {
  return <EventForm mode="create" />
}

export function EditEventPage() {
  const { id } = useParams<{ id: string }>()
  const { data, isPending, isError, error, refetch } = useEvent(id)

  if (isPending) {
    return <Skeleton label="Loading event" />
  }

  if (isError || !data) {
    return (
      <ErrorState
        message={
          error instanceof ApiError
            ? error.message
            : 'Could not load this event. Try again.'
        }
        onRetry={() => void refetch()}
      />
    )
  }

  return <EventForm mode="edit" initial={data} />
}
